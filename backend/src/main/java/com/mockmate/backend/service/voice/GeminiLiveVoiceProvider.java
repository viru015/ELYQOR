package com.mockmate.backend.service.voice;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.VoiceSession;
import com.mockmate.backend.exception.AiServiceException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
public class GeminiLiveVoiceProvider implements VoiceProvider {

    private static final Logger log = LoggerFactory.getLogger(GeminiLiveVoiceProvider.class);
    private static final long MODEL_CACHE_TTL_SECONDS = 900;
    private static final List<String> SUPPORTED_VOICES = List.of("Aoede", "Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Zephyr");

    private final String apiKey;
    private final String wsBaseUrl;
    private final String modelsUrl;
    private final String configuredModel;
    private final List<String> fallbackModels;
    private final String defaultVoice;
    private final boolean verifyModelAvailability;
    private final int timeoutSeconds;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    private volatile String cachedVerifiedModel;
    private volatile Instant modelVerifiedAt;

    public GeminiLiveVoiceProvider(
            RestClient.Builder restBuilder,
            ObjectMapper objectMapper,
            @Value("${voice.gemini.api-key:}") String apiKey,
            @Value("${voice.gemini.ws-url:wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent}") String wsBaseUrl,
            @Value("${voice.gemini.models-url:https://generativelanguage.googleapis.com/v1beta/models}") String modelsUrl,
            @Value("${voice.gemini.model:gemini-2.5-flash-native-audio-preview-12-2025}") String configuredModel,
            @Value("${voice.gemini.fallback-models:gemini-2.5-flash-native-audio-preview-09-2025,gemini-3.1-flash-live-preview,gemini-2.0-flash-live-001}") String fallbackCsv,
            @Value("${voice.gemini.voice:Aoede}") String defaultVoice,
            @Value("${voice.gemini.verify-model-availability:true}") boolean verifyModelAvailability,
            @Value("${voice.gemini.timeout-seconds:15}") int timeoutSeconds) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.wsBaseUrl = wsBaseUrl;
        this.modelsUrl = modelsUrl;
        this.configuredModel = configuredModel;
        this.fallbackModels = Arrays.stream(fallbackCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
        this.defaultVoice = defaultVoice;
        this.verifyModelAvailability = verifyModelAvailability;
        this.timeoutSeconds = Math.max(5, timeoutSeconds);
        this.objectMapper = objectMapper;

        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(this.timeoutSeconds * 1000);
        rf.setReadTimeout(this.timeoutSeconds * 1000);
        this.restClient = restBuilder.requestFactory(rf).build();
    }

    @Override
    public String getId() {
        return "gemini-live";
    }

    @Override
    public String getDisplayName() {
        return "Gemini Live API (Free Tier)";
    }

    @Override
    public boolean isFreeTier() {
        return true;
    }

    @Override
    public ProviderAvailability checkAvailability() {
        if (apiKey.isBlank()) {
            return new ProviderAvailability(
                    getId(), getDisplayName(), true, false, false,
                    configuredModel, defaultVoice, SUPPORTED_VOICES,
                    "GEMINI_API_KEY is not configured on the server.",
                    false);
        }
        try {
            String model = resolveAvailableModel();
            return new ProviderAvailability(
                    getId(), getDisplayName(), true, true, true,
                    model, defaultVoice, SUPPORTED_VOICES,
                    "Gemini Live API ready (" + model + ").",
                    false);
        } catch (QuotaException qe) {
            return new ProviderAvailability(
                    getId(), getDisplayName(), true, true, false,
                    configuredModel, defaultVoice, SUPPORTED_VOICES,
                    qe.getMessage(), true);
        } catch (Exception e) {
            return new ProviderAvailability(
                    getId(), getDisplayName(), true, true, false,
                    configuredModel, defaultVoice, SUPPORTED_VOICES,
                    e.getMessage(), false);
        }
    }

    public String resolveAvailableModel() {
        if (apiKey.isBlank()) {
            throw new AiServiceException("GEMINI_API_KEY is not configured on the server.");
        }
        if (!verifyModelAvailability) {
            return configuredModel;
        }
        Instant now = Instant.now();
        if (cachedVerifiedModel != null && modelVerifiedAt != null
                && now.minusSeconds(MODEL_CACHE_TTL_SECONDS).isBefore(modelVerifiedAt)) {
            return cachedVerifiedModel;
        }

        List<String> candidates = new ArrayList<>();
        candidates.add(configuredModel);
        for (String fb : fallbackModels) {
            if (!candidates.contains(fb)) candidates.add(fb);
        }

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> response = restClient.get()
                    .uri(modelsUrl + "?key=" + apiKey + "&pageSize=100")
                    .retrieve()
                    .body(Map.class);

            Set<String> bidiModels = new LinkedHashSet<>();
            if (response != null && response.get("models") instanceof List<?> list) {
                for (Object item : list) {
                    if (item instanceof Map<?, ?> m) {
                        String rawName = m.get("name") != null ? String.valueOf(m.get("name")) : "";
                        String shortName = rawName.startsWith("models/") ? rawName.substring("models/".length()) : rawName;
                        if (m.get("supportedGenerationMethods") instanceof List<?> methods
                                && methods.stream().anyMatch(x -> "bidiGenerateContent".equalsIgnoreCase(String.valueOf(x)))) {
                            bidiModels.add(shortName);
                        }
                    }
                }
            }

            for (String c : candidates) {
                if (bidiModels.contains(c)) {
                    cachedVerifiedModel = c;
                    modelVerifiedAt = now;
                    log.info("Verified Gemini Live bidiGenerateContent model: {}", c);
                    return c;
                }
            }
            if (!bidiModels.isEmpty()) {
                String first = bidiModels.iterator().next();
                cachedVerifiedModel = first;
                modelVerifiedAt = now;
                log.info("Using account-available Gemini Live model: {}", first);
                return first;
            }
            throw new AiServiceException("No Gemini Live (bidiGenerateContent) model available on this API key.");
        } catch (AiServiceException e) {
            throw e;
        } catch (RestClientResponseException e) {
            int code = e.getStatusCode().value();
            if (code == 429) {
                throw new QuotaException("Gemini Live API free-tier quota or rate limit exceeded (HTTP 429).");
            }
            throw new AiServiceException("Gemini model verification failed (HTTP " + code + ").", e);
        } catch (Exception e) {
            throw new AiServiceException("Gemini model verification failed: " + e.getMessage(), e);
        }
    }

    @Override
    public VoiceBridgeHandle openBridge(
            VoiceSession session,
            Interview interview,
            String instructions,
            String openingPrompt,
            String requestedVoice,
            VoiceBridgeListener listener) {
        String model = resolveAvailableModel();
        String voice = (requestedVoice != null && SUPPORTED_VOICES.contains(requestedVoice.trim()))
                ? requestedVoice.trim()
                : defaultVoice;

        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(timeoutSeconds))
                .build();

        String uri = wsBaseUrl + (wsBaseUrl.contains("?") ? "&" : "?") + "key=" + apiKey;
        GeminiSocketBridge bridge = new GeminiSocketBridge(model, voice, instructions, openingPrompt, listener);
        CompletableFuture<WebSocket> future = httpClient.newWebSocketBuilder()
                .buildAsync(URI.create(uri), bridge);

        future.whenComplete((ws, err) -> {
            if (err != null) {
                log.warn("Gemini Live WebSocket connection failed: {}", err.getMessage());
                boolean quota = err.getMessage() != null && (err.getMessage().contains("429") || err.getMessage().toLowerCase().contains("quota"));
                listener.onError(quota ? "QUOTA_EXCEEDED" : "GEMINI_CONNECT_FAILED",
                        "Failed to connect to Gemini Live API: " + err.getMessage(), quota);
            }
        });

        return bridge;
    }

    private static class QuotaException extends AiServiceException {
        public QuotaException(String message) {
            super(message);
        }
    }

    private class GeminiSocketBridge implements WebSocket.Listener, VoiceBridgeHandle {
        private final String model;
        private final String voice;
        private final String instructions;
        private final String openingPrompt;
        private final VoiceBridgeListener listener;
        private final StringBuilder textBuffer = new StringBuilder();
        private final StringBuilder aiTurnTranscript = new StringBuilder();
        private final StringBuilder candidateTurnTranscript = new StringBuilder();
        private final AtomicBoolean closed = new AtomicBoolean(false);
        private final AtomicBoolean setupDone = new AtomicBoolean(false);
        private volatile WebSocket webSocket;

        GeminiSocketBridge(String model, String voice, String instructions, String openingPrompt, VoiceBridgeListener listener) {
            this.model = model;
            this.voice = voice;
            this.instructions = instructions;
            this.openingPrompt = openingPrompt;
            this.listener = listener;
        }

        @Override
        public String getModel() {
            return model;
        }

        @Override
        public String getVoice() {
            return voice;
        }

        @Override
        public void onOpen(WebSocket ws) {
            this.webSocket = ws;
            ws.request(1);
            try {
                Map<String, Object> setup = new LinkedHashMap<>();
                setup.put("model", "models/" + model);
                setup.put("generationConfig", Map.of(
                        "responseModalities", List.of("AUDIO"),
                        "speechConfig", Map.of(
                                "voiceConfig", Map.of(
                                        "prebuiltVoiceConfig", Map.of("voiceName", voice)
                                )
                        )
                ));
                setup.put("systemInstruction", Map.of(
                        "parts", List.of(Map.of("text", instructions))
                ));
                setup.put("inputAudioTranscription", Map.of());
                setup.put("outputAudioTranscription", Map.of());

                String json = objectMapper.writeValueAsString(Map.of("setup", setup));
                ws.sendText(json, true);
            } catch (Exception e) {
                listener.onError("GEMINI_SETUP_FAILED", "Failed to initialize Gemini Live session.", false);
            }
        }

        @Override
        public CompletionStage<?> onText(WebSocket ws, CharSequence data, boolean last) {
            textBuffer.append(data);
            if (last) {
                String payload = textBuffer.toString();
                textBuffer.setLength(0);
                handleGeminiMessage(payload);
            }
            ws.request(1);
            return null;
        }

        @Override
        public CompletionStage<?> onBinary(WebSocket ws, ByteBuffer data, boolean last) {
            ws.request(1);
            return null;
        }

        @Override
        public CompletionStage<?> onClose(WebSocket ws, int statusCode, String reason) {
            flushTrailingTranscripts(false);
            if (closed.compareAndSet(false, true)) {
                if (statusCode == 1008 || (reason != null && reason.toLowerCase().contains("quota"))) {
                    listener.onError("QUOTA_EXCEEDED",
                            "Gemini Live session closed due to quota or policy limit (" + statusCode + ").", true);
                }
                listener.onClosed(reason != null ? reason : "closed (" + statusCode + ")");
            }
            return null;
        }

        @Override
        public void onError(WebSocket ws, Throwable error) {
            flushTrailingTranscripts(false);
            if (closed.compareAndSet(false, true)) {
                listener.onError("GEMINI_STREAM_ERROR", "Gemini Live stream error: " + error.getMessage(), false);
            }
        }

        @Override
        public void sendAudioChunk(String base64Pcm16) {
            WebSocket ws = this.webSocket;
            if (ws == null || closed.get() || !setupDone.get() || base64Pcm16 == null || base64Pcm16.isBlank()) {
                return;
            }
            try {
                Map<String, Object> msg = Map.of(
                        "realtimeInput", Map.of(
                                "mediaChunks", List.of(Map.of(
                                        "mimeType", "audio/pcm;rate=16000",
                                        "data", base64Pcm16
                                ))
                        )
                );
                ws.sendText(objectMapper.writeValueAsString(msg), true);
            } catch (Exception e) {
                log.debug("Failed forwarding audio chunk to Gemini Live: {}", e.getMessage());
            }
        }

        @Override
        public void endUserTurn() {
            // Gemini Live uses automatic server VAD on audio stream; audioStreamEnd signals mic pause
            WebSocket ws = this.webSocket;
            if (ws == null || closed.get() || !setupDone.get()) return;
            try {
                ws.sendText(objectMapper.writeValueAsString(Map.of("realtimeInput", Map.of("audioStreamEnd", true))), true);
            } catch (Exception ignored) {}
        }

        @Override
        public void interruptModel() {
            // Gemini Live handles barge-in automatically when candidate audio arrives
        }

        @Override
        public void close() {
            flushTrailingTranscripts(false);
            if (closed.compareAndSet(false, true) && webSocket != null) {
                try {
                    webSocket.sendClose(WebSocket.NORMAL_CLOSURE, "Session ended");
                } catch (Exception ignored) {
                    webSocket.abort();
                }
            }
        }

        @SuppressWarnings("unchecked")
        private void handleGeminiMessage(String json) {
            try {
                Map<String, Object> msg = objectMapper.readValue(json, Map.class);
                if (msg.containsKey("setupComplete") && setupDone.compareAndSet(false, true)) {
                    listener.onReady(model, voice);
                    sendOpeningPrompt();
                    return;
                }

                if (msg.get("serverContent") instanceof Map<?, ?> sc) {
                    if (Boolean.TRUE.equals(sc.get("interrupted"))) {
                        flushAiPartial(false);
                        listener.onInterrupted();
                    }

                    if (sc.get("inputTranscription") instanceof Map<?, ?> inTr && inTr.get("text") != null) {
                        String txt = String.valueOf(inTr.get("text"));
                        if (!txt.isBlank()) {
                            candidateTurnTranscript.append(txt);
                            listener.onTranscript("CANDIDATE", candidateTurnTranscript.toString(), null, false);
                        }
                    }

                    if (sc.get("outputTranscription") instanceof Map<?, ?> outTr && outTr.get("text") != null) {
                        flushCandidateFinal();
                        String txt = String.valueOf(outTr.get("text"));
                        if (!txt.isBlank()) {
                            aiTurnTranscript.append(txt);
                            listener.onTranscript("AI", aiTurnTranscript.toString(), null, false);
                        }
                    }

                    if (sc.get("modelTurn") instanceof Map<?, ?> mt && mt.get("parts") instanceof List<?> parts) {
                        flushCandidateFinal();
                        for (Object pObj : parts) {
                            if (pObj instanceof Map<?, ?> part && part.get("inlineData") instanceof Map<?, ?> inline) {
                                Object data = inline.get("data");
                                if (data instanceof String b64 && !b64.isBlank()) {
                                    listener.onAiAudio(24000, b64);
                                }
                            }
                        }
                    }

                    if (Boolean.TRUE.equals(sc.get("turnComplete"))) {
                        flushTrailingTranscripts(true);
                        listener.onTurnComplete();
                    }
                }
            } catch (Exception e) {
                log.debug("Could not parse Gemini Live message: {}", e.getMessage());
            }
        }

        private void sendOpeningPrompt() {
            WebSocket ws = this.webSocket;
            if (ws == null || closed.get()) return;
            try {
                Map<String, Object> turn = Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", openingPrompt))
                );
                Map<String, Object> payload = Map.of(
                        "clientContent", Map.of(
                                "turns", List.of(turn),
                                "turnComplete", true
                        )
                );
                ws.sendText(objectMapper.writeValueAsString(payload), true);
            } catch (Exception e) {
                listener.onError("GEMINI_PROMPT_FAILED", "Failed to start Gemini Live opening prompt.", false);
            }
        }

        private void flushCandidateFinal() {
            if (candidateTurnTranscript.length() > 0) {
                String text = candidateTurnTranscript.toString().trim();
                candidateTurnTranscript.setLength(0);
                if (!text.isBlank()) {
                    listener.onTranscript("CANDIDATE", text, null, true);
                }
            }
        }

        private void flushAiPartial(boolean isFinal) {
            if (aiTurnTranscript.length() > 0) {
                String text = aiTurnTranscript.toString().trim();
                aiTurnTranscript.setLength(0);
                if (!text.isBlank()) {
                    listener.onTranscript("AI", text, null, isFinal);
                }
            }
        }

        private void flushTrailingTranscripts(boolean isFinal) {
            flushCandidateFinal();
            flushAiPartial(isFinal);
        }
    }
}
