package com.mockmate.backend.service.voice;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.exception.AiServiceException;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class VoiceProviderRegistryTest {

    @Test
    void doesNotSilentlyFallbackToUnconfiguredLocalProvider() {
        GeminiLiveVoiceProvider gemini = new GeminiLiveVoiceProvider(
                RestClient.builder(), new ObjectMapper(),
                "", "wss://example.com", "https://example.com",
                "gemini-2.5-flash-native-audio-preview-12-2025",
                "gemini-2.0-flash-live-001", "Aoede", false, 10);

        SelfHostedVoiceProvider selfHosted = new SelfHostedVoiceProvider(
                RestClient.builder(), false, "en_US-lessac-medium",
                "http://localhost:8001", "key");

        // Even with allowLocalFallback=true, unconfigured self-hosted must NOT claim available
        VoiceProviderRegistry registry = new VoiceProviderRegistry(gemini, selfHosted, "gemini-live", true);

        assertThat(gemini.checkAvailability().available()).isFalse();
        assertThat(selfHosted.checkAvailability().available()).isFalse();
        assertThatThrownBy(() -> registry.resolveProvider(null))
                .isInstanceOf(AiServiceException.class)
                .hasMessageContaining("GEMINI_API_KEY")
                .hasMessageContaining("Text Interview mode");
    }

    @Test
    void resolvesGeminiLiveWhenApiKeyConfiguredWithoutNetworkCheck() {
        GeminiLiveVoiceProvider gemini = new GeminiLiveVoiceProvider(
                RestClient.builder(), new ObjectMapper(),
                "test-gemini-key", "wss://example.com", "https://example.com",
                "gemini-2.5-flash-native-audio-preview-12-2025",
                "gemini-2.0-flash-live-001", "Aoede", false, 10);

        SelfHostedVoiceProvider selfHosted = new SelfHostedVoiceProvider(
                RestClient.builder(), false, "en_US-lessac-medium",
                "http://localhost:8001", "key");

        VoiceProviderRegistry registry = new VoiceProviderRegistry(gemini, selfHosted, "gemini-live", false);
        VoiceProviderRegistry.ResolvedVoiceProvider resolved = registry.resolveProvider(null);

        assertThat(resolved.provider().getId()).isEqualTo("gemini-live");
        assertThat(resolved.availability().freeTier()).isTrue();
        assertThat(resolved.fallbackActivated()).isFalse();
    }
}
