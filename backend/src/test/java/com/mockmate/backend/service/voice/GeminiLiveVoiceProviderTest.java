package com.mockmate.backend.service.voice;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class GeminiLiveVoiceProviderTest {

    private GeminiLiveVoiceProvider newProvider() {
        return new GeminiLiveVoiceProvider(
                RestClient.builder(),
                new ObjectMapper(),
                "test-key-never-called-over-network",
                "wss://example.invalid/ws",
                "https://example.invalid/models",
                "gemini-2.5-flash-native-audio-preview-12-2025",
                "",
                "Aoede",
                false,
                5
        );
    }

    @Test
    void handlesSetupCompleteAndServerContentInBinaryWebSocketFrames() {
        GeminiLiveVoiceProvider provider = newProvider();
        List<String> events = new ArrayList<>();
        List<Integer> sampleRates = new ArrayList<>();

        VoiceProvider.VoiceBridgeListener listener = new VoiceProvider.VoiceBridgeListener() {
            @Override
            public void onReady(String model, String voice) {
                events.add("ready:" + model + ":" + voice);
            }

            @Override
            public void onAiAudio(int sampleRate, String base64Pcm) {
                sampleRates.add(sampleRate);
                events.add("audio:" + base64Pcm);
            }

            @Override
            public void onTranscript(String speaker, String text, String itemId, boolean isFinal) {
                events.add("transcript:" + speaker + ":" + isFinal + ":" + text);
            }

            @Override
            public void onInterrupted() {
                events.add("interrupted");
            }

            @Override
            public void onTurnComplete() {
                events.add("turn_complete");
            }

            @Override
            public void onError(String code, String message, boolean quotaExceeded) {
                events.add("error:" + code + ":" + quotaExceeded);
            }

            @Override
            public void onClosed(String reason) {
                events.add("closed:" + reason);
            }
        };

        GeminiLiveVoiceProvider.GeminiSocketBridge bridge = provider.createBridge(
                "gemini-2.5-flash-native-audio-preview-12-2025",
                "Aoede",
                "Conduct interview",
                "Introduce yourself and ask question 1.",
                listener
        );

        WebSocket mockWs = mock(WebSocket.class);
        when(mockWs.sendText(any(CharSequence.class), anyBoolean()))
                .thenReturn(CompletableFuture.completedFuture(mockWs));

        bridge.onOpen(mockWs);
        // Verify initial setup frame sent
        verify(mockWs, times(1)).sendText(argThat(s -> s.toString().contains("\"setup\"")), eq(true));

        // Gemini Live BidiGenerateContent transmits JSON over binary frames (including setupComplete)
        byte[] setupBytes = "{\"setupComplete\":{}}".getBytes(StandardCharsets.UTF_8);
        bridge.onBinary(mockWs, ByteBuffer.wrap(setupBytes), true);

        assertThat(events).containsExactly("ready:gemini-2.5-flash-native-audio-preview-12-2025:Aoede");
        verify(mockWs, times(1)).sendText(argThat(s -> s.toString().contains("\"clientContent\"")), eq(true));

        // Send fragmented binary serverContent with audio + outputTranscription + turnComplete
        String serverMsg = """
                {
                  "serverContent": {
                    "outputTranscription": {"text": "Hello! Tell me about Java concurrency."},
                    "modelTurn": {
                      "parts": [
                        {"inlineData": {"mimeType": "audio/pcm;rate=24000", "data": "AAECAw=="}}
                      ]
                    },
                    "turnComplete": true
                  }
                }
                """;
        byte[] all = serverMsg.getBytes(StandardCharsets.UTF_8);
        int mid = all.length / 2;
        bridge.onBinary(mockWs, ByteBuffer.wrap(all, 0, mid), false);
        bridge.onBinary(mockWs, ByteBuffer.wrap(all, mid, all.length - mid), true);

        assertThat(sampleRates).containsExactly(24000);
        assertThat(events).contains(
                "audio:AAECAw==",
                "transcript:AI:false:Hello! Tell me about Java concurrency.",
                "transcript:AI:true:Hello! Tell me about Java concurrency.",
                "turn_complete"
        );
    }

    @Test
    void surfacesErrorOnPrematureCloseOrGeminiErrorJson() {
        GeminiLiveVoiceProvider provider = newProvider();
        AtomicReference<String> errorCode = new AtomicReference<>();
        AtomicReference<Boolean> quotaFlag = new AtomicReference<>();

        VoiceProvider.VoiceBridgeListener listener = new VoiceProvider.VoiceBridgeListener() {
            @Override public void onReady(String model, String voice) {}
            @Override public void onAiAudio(int sampleRate, String base64Pcm) {}
            @Override public void onTranscript(String speaker, String text, String itemId, boolean isFinal) {}
            @Override public void onInterrupted() {}
            @Override public void onTurnComplete() {}
            @Override public void onClosed(String reason) {}
            @Override
            public void onError(String code, String message, boolean quotaExceeded) {
                errorCode.set(code);
                quotaFlag.set(quotaExceeded);
            }
        };

        GeminiLiveVoiceProvider.GeminiSocketBridge b1 = provider.createBridge(
                "gemini-2.5-flash-native-audio-preview-12-2025", "Aoede", "inst", "open", listener);
        WebSocket mockWs = mock(WebSocket.class);
        when(mockWs.sendText(anyString(), anyBoolean())).thenReturn(CompletableFuture.completedFuture(mockWs));
        b1.onOpen(mockWs);
        b1.onClose(mockWs, 1007, "Invalid setup field");

        assertThat(errorCode.get()).isEqualTo("GEMINI_SETUP_FAILED");
        assertThat(quotaFlag.get()).isFalse();

        errorCode.set(null);
        GeminiLiveVoiceProvider.GeminiSocketBridge b2 = provider.createBridge(
                "gemini-2.5-flash-native-audio-preview-12-2025", "Aoede", "inst", "open", listener);
        b2.onOpen(mockWs);
        String quotaErr = "{\"error\":{\"code\":429,\"status\":\"RESOURCE_EXHAUSTED\",\"message\":\"Quota exceeded\"}}";
        b2.onBinary(mockWs, ByteBuffer.wrap(quotaErr.getBytes(StandardCharsets.UTF_8)), true);

        assertThat(errorCode.get()).isEqualTo("QUOTA_EXCEEDED");
        assertThat(quotaFlag.get()).isTrue();
    }

    @Test
    void emitsSetupTimeoutWhenSetupCompleteNeverArrives() throws Exception {
        GeminiLiveVoiceProvider provider = newProvider();
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> errorCode = new AtomicReference<>();

        VoiceProvider.VoiceBridgeListener listener = new VoiceProvider.VoiceBridgeListener() {
            @Override public void onReady(String model, String voice) {}
            @Override public void onAiAudio(int sampleRate, String base64Pcm) {}
            @Override public void onTranscript(String speaker, String text, String itemId, boolean isFinal) {}
            @Override public void onInterrupted() {}
            @Override public void onTurnComplete() {}
            @Override public void onClosed(String reason) {}
            @Override
            public void onError(String code, String message, boolean quotaExceeded) {
                errorCode.set(code);
                latch.countDown();
            }
        };

        GeminiLiveVoiceProvider.GeminiSocketBridge bridge = provider.createBridge(
                "gemini-2.5-flash-native-audio-preview-12-2025", "Aoede", "inst", "open", listener);
        WebSocket mockWs = mock(WebSocket.class);
        when(mockWs.sendText(anyString(), anyBoolean())).thenReturn(CompletableFuture.completedFuture(mockWs));
        bridge.onOpen(mockWs);
        bridge.scheduleSetupTimeout(50);

        assertThat(latch.await(2, TimeUnit.SECONDS)).isTrue();
        assertThat(errorCode.get()).isEqualTo("GEMINI_SETUP_TIMEOUT");
        verify(mockWs, atLeastOnce()).abort();
    }
}
