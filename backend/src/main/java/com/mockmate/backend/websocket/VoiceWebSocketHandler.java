package com.mockmate.backend.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.security.JwtService;
import com.mockmate.backend.service.UserService;
import com.mockmate.backend.service.VoiceInterviewService;
import com.mockmate.backend.service.voice.VoiceProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class VoiceWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(VoiceWebSocketHandler.class);

    private final JwtService jwtService;
    private final UserService userService;
    private final VoiceInterviewService voiceInterviewService;
    private final ObjectMapper objectMapper;
    private final Map<String, ActiveBridge> bridges = new ConcurrentHashMap<>();

    public VoiceWebSocketHandler(
            JwtService jwtService,
            UserService userService,
            VoiceInterviewService voiceInterviewService,
            ObjectMapper objectMapper) {
        this.jwtService = jwtService;
        this.userService = userService;
        this.voiceInterviewService = voiceInterviewService;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession wsSession) throws Exception {
        URI uri = wsSession.getUri();
        if (uri == null) {
            wsSession.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        String[] segments = uri.getPath().split("/");
        // Expected path: /ws/voice/{interviewId}/{sessionId}
        if (segments.length < 5) {
            wsSession.close(CloseStatus.BAD_DATA);
            return;
        }

        UUID interviewId;
        UUID voiceSessionId;
        try {
            interviewId = UUID.fromString(segments[segments.length - 2]);
            voiceSessionId = UUID.fromString(segments[segments.length - 1]);
        } catch (Exception e) {
            wsSession.close(CloseStatus.BAD_DATA);
            return;
        }

        String token = extractQueryParam(uri.getRawQuery(), "token");
        if (token == null || token.isBlank()) {
            wsSession.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        User user;
        try {
            String email = jwtService.extractUsername(token);
            user = userService.getUserByEmail(email);
        } catch (Exception e) {
            wsSession.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        VoiceInterviewService.BridgeSessionContext ctx;
        try {
            ctx = voiceInterviewService.loadAuthorizedBridgeContext(interviewId, voiceSessionId, user.getId());
        } catch (Exception e) {
            sendJson(wsSession, Map.of("type", "error", "code", "UNAUTHORIZED_OR_EXPIRED", "message", e.getMessage()));
            wsSession.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        AtomicInteger seqCounter = new AtomicInteger(ctx.nextSequenceIndex());
        VoiceProvider.VoiceBridgeListener listener = new VoiceProvider.VoiceBridgeListener() {
            @Override
            public void onReady(String model, String voice) {
                sendJson(wsSession, Map.of(
                        "type", "ready",
                        "provider", ctx.provider().getId(),
                        "providerDisplayName", ctx.provider().getDisplayName(),
                        "model", model,
                        "voice", voice,
                        "remainingSeconds", ctx.remainingSeconds()
                ));
            }

            @Override
            public void onAiAudio(int sampleRate, String base64Pcm) {
                sendJson(wsSession, Map.of(
                        "type", "ai_audio",
                        "sampleRate", sampleRate,
                        "data", base64Pcm
                ));
            }

            @Override
            public void onTranscript(String speaker, String text, String itemId, boolean isFinal) {
                int seq = isFinal ? seqCounter.getAndIncrement() : seqCounter.get();
                if (isFinal) {
                    voiceInterviewService.persistBridgeTranscriptTurn(
                            interviewId, voiceSessionId, speaker, text, itemId, seq, true);
                }
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("type", "transcript");
                payload.put("speaker", speaker);
                payload.put("text", text);
                payload.put("sequenceIndex", seq);
                payload.put("isFinal", isFinal);
                if (itemId != null) payload.put("itemId", itemId);
                sendJson(wsSession, payload);
            }

            @Override
            public void onInterrupted() {
                sendJson(wsSession, Map.of("type", "interrupted"));
            }

            @Override
            public void onTurnComplete() {
                sendJson(wsSession, Map.of("type", "turn_complete"));
            }

            @Override
            public void onError(String code, String message, boolean quotaExceeded) {
                sendJson(wsSession, Map.of(
                        "type", "error",
                        "code", code != null ? code : "VOICE_ERROR",
                        "message", message != null ? message : "Voice provider error",
                        "quotaExceeded", quotaExceeded
                ));
            }

            @Override
            public void onClosed(String reason) {
                sendJson(wsSession, Map.of("type", "provider_closed", "reason", reason != null ? reason : "closed"));
            }
        };

        try {
            VoiceProvider.VoiceBridgeHandle handle = ctx.provider().openBridge(
                    ctx.session(),
                    ctx.interview(),
                    ctx.instructions(),
                    ctx.openingPrompt(),
                    ctx.session().getVoice(),
                    listener
            );
            bridges.put(wsSession.getId(), new ActiveBridge(handle));
        } catch (Exception e) {
            log.warn("Failed opening voice bridge for session {}: {}", voiceSessionId, e.getMessage());
            sendJson(wsSession, Map.of("type", "error", "code", "BRIDGE_OPEN_FAILED", "message", e.getMessage()));
            wsSession.close(CloseStatus.SERVER_ERROR);
        }
    }

    @Override
    @SuppressWarnings("unchecked")
    protected void handleTextMessage(WebSocketSession wsSession, TextMessage message) {
        ActiveBridge bridge = bridges.get(wsSession.getId());
        if (bridge == null) return;
        try {
            Map<String, Object> msg = objectMapper.readValue(message.getPayload(), Map.class);
            String type = msg.get("type") != null ? String.valueOf(msg.get("type")) : "";
            switch (type) {
                case "audio_chunk" -> {
                    Object data = msg.get("data");
                    if (data instanceof String b64 && !b64.isBlank()) {
                        bridge.handle.sendAudioChunk(b64);
                    }
                }
                case "end_of_turn" -> bridge.handle.endUserTurn();
                case "interrupt" -> bridge.handle.interruptModel();
                default -> {}
            }
        } catch (Exception e) {
            log.debug("Ignoring malformed client WS message: {}", e.getMessage());
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession wsSession, CloseStatus status) {
        ActiveBridge bridge = bridges.remove(wsSession.getId());
        if (bridge != null) {
            bridge.handle.close();
        }
    }

    private void sendJson(WebSocketSession wsSession, Map<String, Object> payload) {
        if (!wsSession.isOpen()) return;
        synchronized (wsSession) {
            try {
                if (wsSession.isOpen()) {
                    wsSession.sendMessage(new TextMessage(objectMapper.writeValueAsString(payload)));
                }
            } catch (Exception e) {
                log.debug("WS send error: {}", e.getMessage());
            }
        }
    }

    private String extractQueryParam(String query, String key) {
        if (query == null || query.isBlank()) return null;
        for (String pair : query.split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0 && pair.substring(0, idx).equals(key)) {
                return URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
            }
        }
        return null;
    }

    private record ActiveBridge(VoiceProvider.VoiceBridgeHandle handle) {}
}
