package com.mockmate.backend.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.entity.VoiceSession;
import com.mockmate.backend.security.JwtService;
import com.mockmate.backend.service.UserService;
import com.mockmate.backend.service.VoiceInterviewService;
import com.mockmate.backend.service.voice.VoiceProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.net.URI;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VoiceWebSocketHandlerTest {

    @Mock JwtService jwtService;
    @Mock UserService userService;
    @Mock VoiceInterviewService voiceInterviewService;
    @Mock VoiceProvider voiceProvider;

    private VoiceWebSocketHandler handler;
    private UUID interviewId;
    private UUID sessionId;
    private UUID userId;
    private User user;

    @BeforeEach
    void setUp() {
        handler = new VoiceWebSocketHandler(jwtService, userService, voiceInterviewService, new ObjectMapper());
        interviewId = UUID.fromString("11111111-1111-1111-1111-111111111111");
        sessionId = UUID.fromString("22222222-2222-2222-2222-222222222222");
        userId = UUID.fromString("33333333-3333-3333-3333-333333333333");
        user = new User("voice@example.com", "hash", "Voice User");
        user.setId(userId);
        user.setActive(true);
    }

    @Test
    void rejectsMissingOrInvalidTokenWithAuthErrorFrame() throws Exception {
        WebSocketSession wsSession = mock(WebSocketSession.class);
        when(wsSession.isOpen()).thenReturn(true);
        when(wsSession.getUri()).thenReturn(URI.create("ws://localhost:8080/ws/voice/" + interviewId + "/" + sessionId));

        handler.afterConnectionEstablished(wsSession);

        ArgumentCaptor<TextMessage> msgCaptor = ArgumentCaptor.forClass(TextMessage.class);
        verify(wsSession).sendMessage(msgCaptor.capture());
        assertThat(msgCaptor.getValue().getPayload()).contains("\"AUTH_FAILED\"");
        verify(wsSession).close(CloseStatus.POLICY_VIOLATION);

        // Invalid token
        WebSocketSession wsBad = mock(WebSocketSession.class);
        when(wsBad.isOpen()).thenReturn(true);
        when(wsBad.getUri()).thenReturn(URI.create("ws://localhost:8080/ws/voice/" + interviewId + "/" + sessionId + "?token=bad"));
        when(jwtService.extractUsername("bad")).thenThrow(new RuntimeException("bad jwt"));

        handler.afterConnectionEstablished(wsBad);
        verify(wsBad).sendMessage(argThat(m -> ((TextMessage) m).getPayload().contains("\"AUTH_FAILED\"")));
        verify(wsBad).close(CloseStatus.POLICY_VIOLATION);
    }

    @Test
    void relaysReadyAndForwardsAudioChunksAndSupersedesDuplicateSockets() throws Exception {
        WebSocketSession ws1 = mock(WebSocketSession.class);
        when(ws1.getId()).thenReturn("sock-1");
        when(ws1.isOpen()).thenReturn(true);
        when(ws1.getUri()).thenReturn(URI.create("ws://localhost:8080/ws/voice/" + interviewId + "/" + sessionId + "?token=ok"));

        WebSocketSession ws2 = mock(WebSocketSession.class);
        when(ws2.getId()).thenReturn("sock-2");
        when(ws2.getUri()).thenReturn(URI.create("ws://localhost:8080/ws/voice/" + interviewId + "/" + sessionId + "?token=ok"));

        when(jwtService.extractUsername("ok")).thenReturn("voice@example.com");
        when(userService.getUserByEmail("voice@example.com")).thenReturn(user);

        Interview iv = new Interview();
        iv.setId(interviewId);
        VoiceSession vs = new VoiceSession();
        vs.setId(sessionId);
        vs.setVoice("Aoede");

        when(voiceProvider.getId()).thenReturn("gemini-live");
        when(voiceProvider.getDisplayName()).thenReturn("Gemini Live API (Free Tier)");

        VoiceInterviewService.BridgeSessionContext ctx = new VoiceInterviewService.BridgeSessionContext(
                iv, vs, voiceProvider, "instructions", "opening", 1800, 0);
        when(voiceInterviewService.loadAuthorizedBridgeContext(interviewId, sessionId, userId)).thenReturn(ctx);

        VoiceProvider.VoiceBridgeHandle handle1 = mock(VoiceProvider.VoiceBridgeHandle.class);
        VoiceProvider.VoiceBridgeHandle handle2 = mock(VoiceProvider.VoiceBridgeHandle.class);
        when(voiceProvider.openBridge(any(), any(), anyString(), anyString(), anyString(), any()))
                .thenAnswer(inv -> {
                    VoiceProvider.VoiceBridgeListener listener = inv.getArgument(5);
                    listener.onReady("gemini-2.5-flash-native-audio-preview-12-2025", "Aoede");
                    return handle1;
                })
                .thenReturn(handle2);

        handler.afterConnectionEstablished(ws1);

        verify(ws1).sendMessage(argThat(m -> ((TextMessage) m).getPayload().contains("\"type\":\"ready\"")));

        handler.handleTextMessage(ws1, new TextMessage("{\"type\":\"audio_chunk\",\"data\":\"AAAA\"}"));
        verify(handle1).sendAudioChunk("AAAA");

        // Second socket for the same voiceSessionId closes superseded handle1 and ws1
        handler.afterConnectionEstablished(ws2);
        verify(handle1).close();
        verify(ws1).close(CloseStatus.NORMAL);
    }
}
