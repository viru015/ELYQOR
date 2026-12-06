package com.mockmate.backend.service.voice;

import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.VoiceSession;
import com.mockmate.backend.exception.AiServiceException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
public class SelfHostedVoiceProvider implements VoiceProvider {

    private static final Logger log = LoggerFactory.getLogger(SelfHostedVoiceProvider.class);

    private final boolean enabled;
    private final String defaultVoice;
    private final String aiServiceUrl;
    private final String internalKey;
    private final RestClient restClient;

    public SelfHostedVoiceProvider(
            RestClient.Builder builder,
            @Value("${voice.self-hosted.enabled:false}") boolean enabled,
            @Value("${voice.self-hosted.voice:en_US-lessac-medium}") String defaultVoice,
            @Value("${ai.service.url:http://localhost:8001}") String aiServiceUrl,
            @Value("${ai.service.internal-key:dev-internal-key-change-me}") String internalKey) {
        this.enabled = enabled;
        this.defaultVoice = defaultVoice;
        this.aiServiceUrl = aiServiceUrl.endsWith("/") ? aiServiceUrl.substring(0, aiServiceUrl.length() - 1) : aiServiceUrl;
        this.internalKey = internalKey;

        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(5000);
        rf.setReadTimeout(60000);
        this.restClient = builder.requestFactory(rf).baseUrl(this.aiServiceUrl).build();
    }

    @Override
    public String getId() {
        return "self-hosted";
    }

    @Override
    public String getDisplayName() {
        return "Self-Hosted Local Voice Stack (STT + LLM + TTS)";
    }

    @Override
    public boolean isFreeTier() {
        return true;
    }

    @Override
    @SuppressWarnings("unchecked")
    public ProviderAvailability checkAvailability() {
        if (!enabled) {
            return new ProviderAvailability(
                    getId(), getDisplayName(), true, false, false,
                    "local-unconfigured", defaultVoice, List.of(defaultVoice),
                    "Self-hosted voice provider is disabled (set SELF_HOSTED_VOICE_ENABLED=true and start local STT/LLM/TTS services).",
                    false);
        }

        try {
            Map<String, Object> health = restClient.get()
                    .uri("/ai/voice/self-hosted/health")
                    .header("X-Internal-Key", internalKey)
                    .retrieve()
                    .body(Map.class);

            boolean available = health != null && Boolean.TRUE.equals(health.get("available"));
            String model = health != null && health.get("llm_model") != null
                    ? String.valueOf(health.get("llm_model"))
                    : "local-llm";
            String reason = health != null && health.get("reason") != null
                    ? String.valueOf(health.get("reason"))
                    : "Self-hosted voice health check returned no details.";

            return new ProviderAvailability(
                    getId(), getDisplayName(), true, true, available,
                    model, defaultVoice, List.of(defaultVoice), reason, false);
        } catch (Exception e) {
            return new ProviderAvailability(
                    getId(), getDisplayName(), true, true, false,
                    "local-unavailable", defaultVoice, List.of(defaultVoice),
                    "Self-hosted AI voice endpoint is unreachable at " + aiServiceUrl + ": " + e.getMessage(),
                    false);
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
        ProviderAvailability availability = checkAvailability();
        if (!availability.available()) {
            throw new AiServiceException(availability.statusReason());
        }

        String voice = (requestedVoice != null && !requestedVoice.isBlank()) ? requestedVoice.trim() : defaultVoice;
        SelfHostedBridge bridge = new SelfHostedBridge(
                availability.activeModel(), voice, interview, instructions, openingPrompt, listener);
        bridge.start();
        return bridge;
    }

    private class SelfHostedBridge implements VoiceBridgeHandle {
        private static final int SAMPLE_RATE = 16000;
        private static final int SILENCE_THRESHOLD_RMS = 320;
        private static final int SILENCE_CHUNKS_TO_END = 18; // ~1.1s at 64ms chunks
        private static final int MIN_SPEECH_BYTES = SAMPLE_RATE * 2 / 2; // >= 0.5s speech

        private final String model;
        private final String voice;
        private final Interview interview;
        private final String instructions;
        private final String openingPrompt;
        private final VoiceBridgeListener listener;
        private final List<Map<String, String>> conversationHistory = Collections.synchronizedList(new ArrayList<>());
        private final ByteArrayOutputStream audioBuffer = new ByteArrayOutputStream();
        private final ExecutorService executor = Executors.newSingleThreadExecutor();
        private final AtomicBoolean closed = new AtomicBoolean(false);
        private final AtomicBoolean processingTurn = new AtomicBoolean(false);
        private int consecutiveSilentChunks = 0;
        private boolean speechDetected = false;

        SelfHostedBridge(String model, String voice, Interview interview,
                         String instructions, String openingPrompt, VoiceBridgeListener listener) {
            this.model = model;
            this.voice = voice;
            this.interview = interview;
            this.instructions = instructions;
            this.openingPrompt = openingPrompt;
            this.listener = listener;
        }

        void start() {
            executor.submit(() -> {
                if (closed.get()) return;
                listener.onReady(model, voice);
                runOpeningTurn();
            });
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
        public synchronized void sendAudioChunk(String base64Pcm16) {
            if (closed.get() || processingTurn.get() || base64Pcm16 == null || base64Pcm16.isBlank()) {
                return;
            }
            byte[] pcm = Base64.getDecoder().decode(base64Pcm16);
            double rms = computeRms(pcm);
            if (rms >= SILENCE_THRESHOLD_RMS) {
                speechDetected = true;
                consecutiveSilentChunks = 0;
            } else if (speechDetected) {
                consecutiveSilentChunks++;
            }

            if (speechDetected) {
                audioBuffer.writeBytes(pcm);
                if (consecutiveSilentChunks >= SILENCE_CHUNKS_TO_END && audioBuffer.size() >= MIN_SPEECH_BYTES) {
                    byte[] captured = audioBuffer.toByteArray();
                    audioBuffer.reset();
                    speechDetected = false;
                    consecutiveSilentChunks = 0;
                    submitSpeechTurn(captured);
                }
            }
        }

        @Override
        public synchronized void endUserTurn() {
            if (closed.get() || processingTurn.get()) return;
            if (audioBuffer.size() >= MIN_SPEECH_BYTES) {
                byte[] captured = audioBuffer.toByteArray();
                audioBuffer.reset();
                speechDetected = false;
                consecutiveSilentChunks = 0;
                submitSpeechTurn(captured);
            }
        }

        @Override
        public void interruptModel() {
            // Self-hosted turn synthesis is turn-based; browser immediately stops playback
        }

        @Override
        public void close() {
            if (closed.compareAndSet(false, true)) {
                executor.shutdownNow();
                listener.onClosed("session ended");
            }
        }

        @SuppressWarnings("unchecked")
        private void runOpeningTurn() {
            processingTurn.set(true);
            try {
                Map<String, Object> body = Map.of(
                        "instructions", instructions,
                        "prompt", openingPrompt,
                        "history", List.of(),
                        "voice", voice,
                        "job_role", interview.getJobRole()
                );
                Map<String, Object> res = restClient.post()
                        .uri("/ai/voice/self-hosted/open")
                        .header("X-Internal-Key", internalKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                emitAiTurnResponse(res);
            } catch (Exception e) {
                log.warn("Self-hosted opening turn failed: {}", e.getMessage());
                listener.onError("SELF_HOSTED_ERROR", "Self-hosted voice turn failed: " + e.getMessage(), false);
            } finally {
                processingTurn.set(false);
            }
        }

        @SuppressWarnings("unchecked")
        private void submitSpeechTurn(byte[] pcmBytes) {
            if (closed.get()) return;
            processingTurn.set(true);
            executor.submit(() -> {
                try {
                    Map<String, Object> body = Map.of(
                            "audio_pcm16_base64", Base64.getEncoder().encodeToString(pcmBytes),
                            "sample_rate", SAMPLE_RATE,
                            "instructions", instructions,
                            "history", new ArrayList<>(conversationHistory),
                            "voice", voice,
                            "job_role", interview.getJobRole()
                    );
                    Map<String, Object> res = restClient.post()
                            .uri("/ai/voice/self-hosted/turn")
                            .header("X-Internal-Key", internalKey)
                            .contentType(MediaType.APPLICATION_JSON)
                            .body(body)
                            .retrieve()
                            .body(Map.class);

                    if (res != null && res.get("candidate_transcript") instanceof String cand && !cand.isBlank()) {
                        conversationHistory.add(Map.of("role", "user", "content", cand));
                        listener.onTranscript("CANDIDATE", cand, null, true);
                    }
                    emitAiTurnResponse(res);
                } catch (Exception e) {
                    log.warn("Self-hosted voice turn failed: {}", e.getMessage());
                    listener.onError("SELF_HOSTED_ERROR", "Self-hosted voice processing failed: " + e.getMessage(), false);
                } finally {
                    processingTurn.set(false);
                }
            });
        }

        private void emitAiTurnResponse(Map<String, Object> res) {
            if (res == null || closed.get()) return;
            String aiText = res.get("ai_transcript") != null ? String.valueOf(res.get("ai_transcript")) : "";
            String audioB64 = res.get("ai_audio_pcm16_base64") != null ? String.valueOf(res.get("ai_audio_pcm16_base64")) : "";
            int rate = res.get("sample_rate") instanceof Number n ? n.intValue() : 22050;

            if (!aiText.isBlank()) {
                conversationHistory.add(Map.of("role", "assistant", "content", aiText));
                listener.onTranscript("AI", aiText, null, true);
            }
            if (!audioB64.isBlank()) {
                listener.onAiAudio(rate, audioB64);
            }
            listener.onTurnComplete();
        }

        private double computeRms(byte[] pcm16Le) {
            if (pcm16Le.length < 2) return 0;
            ByteBuffer bb = ByteBuffer.wrap(pcm16Le).order(ByteOrder.LITTLE_ENDIAN);
            long sumSq = 0;
            int samples = pcm16Le.length / 2;
            for (int i = 0; i < samples; i++) {
                short s = bb.getShort();
                sumSq += (long) s * s;
            }
            return Math.sqrt((double) sumSq / samples);
        }
    }
}
