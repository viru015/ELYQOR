package com.mockmate.backend.websocket;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Regression tests for WebSocket origin configuration.
 * Verifies that allowed origin patterns are read from configuration,
 * localhost development defaults are preserved, and unknown
 * origins are rejected. Never allows wildcard origins.
 */
class VoiceWebSocketConfigTest {

    @Test
    void localhostPatternsAreAllowedByDefault() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns(null);
        assertThat(patterns).contains("http://localhost*", "http://127.0.0.1*");
        assertThat(patterns).doesNotContain("*");
    }

    @Test
    void emptyStringOriginsFallsBackToLocalhost() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("");
        assertThat(patterns).contains("http://localhost*", "http://127.0.0.1*");
        assertThat(patterns).doesNotContain("*");
    }

    @Test
    void productionOriginIsAllowedAsExactPattern() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("https://elyqor-frontend.onrender.com");
        assertThat(patterns).contains("https://elyqor-frontend.onrender.com");
        assertThat(patterns).contains("http://localhost*");
        assertThat(patterns).doesNotContain("*");
    }

    @Test
    void localhostOriginWithPortIsConvertedToPattern() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("http://localhost:5173");
        assertThat(patterns).contains("http://localhost*");
    }

    @Test
    void localhostOriginWithoutPortIsConvertedToPattern() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("http://localhost");
        assertThat(patterns).contains("http://localhost*");
    }

    @Test
    void commaSeparatedOriginsAreParsed() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("https://app.example.com, http://localhost:3000");
        assertThat(patterns).contains("https://app.example.com", "http://localhost*");
        assertThat(patterns).doesNotContain("*");
    }

    @Test
    void unknownOriginIsNotInAllowedPatterns() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("https://elyqor-frontend.onrender.com");
        assertThat(patterns).doesNotContain("https://evil.example.com");
        assertThat(patterns).doesNotContain("*");
    }

    @Test
    void whitespaceAroundCommaSeparatedOriginsIsTrimmed() {
        List<String> patterns = VoiceWebSocketConfig.parseAllowedOriginPatterns("  https://app.example.com , https://elyqor-frontend.onrender.com  ");
        assertThat(patterns).contains("https://app.example.com", "https://elyqor-frontend.onrender.com");
    }
}
