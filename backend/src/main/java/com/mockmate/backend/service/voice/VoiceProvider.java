package com.mockmate.backend.service.voice;

import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.VoiceSession;

import java.util.List;

public interface VoiceProvider {

    String getId();

    String getDisplayName();

    boolean isFreeTier();

    ProviderAvailability checkAvailability();

    VoiceBridgeHandle openBridge(
            VoiceSession session,
            Interview interview,
            String instructions,
            String openingPrompt,
            String requestedVoice,
            VoiceBridgeListener listener
    );

    record ProviderAvailability(
            String providerId,
            String displayName,
            boolean freeTier,
            boolean configured,
            boolean available,
            String activeModel,
            String defaultVoice,
            List<String> supportedVoices,
            String statusReason,
            boolean quotaExceeded
    ) {}

    interface VoiceBridgeHandle extends AutoCloseable {
        String getModel();
        String getVoice();
        void sendAudioChunk(String base64Pcm16);
        void endUserTurn();
        void interruptModel();
        @Override
        void close();
    }

    interface VoiceBridgeListener {
        void onReady(String model, String voice);
        void onAiAudio(int sampleRate, String base64Pcm);
        void onTranscript(String speaker, String text, String itemId, boolean isFinal);
        void onInterrupted();
        void onTurnComplete();
        void onError(String code, String message, boolean quotaExceeded);
        void onClosed(String reason);
    }
}
