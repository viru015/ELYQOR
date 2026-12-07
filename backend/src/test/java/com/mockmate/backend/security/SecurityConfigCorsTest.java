package com.mockmate.backend.security;

import org.junit.jupiter.api.Test;
import org.springframework.web.cors.CorsConfiguration;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Regression tests for CORS configuration.
 * Verifies that allowed origins are read from configuration,
 * localhost development defaults are preserved, and unknown
 * origins are rejected. Never allows wildcard origins.
 */
class SecurityConfigCorsTest {

    @Test
    void localhostOriginsAreAllowedByDefault() {
        List<String> origins = SecurityConfig.parseAllowedOrigins(null);
        assertThat(origins).contains("http://localhost:5173", "http://localhost");
        assertThat(origins).doesNotContain("*");
    }

    @Test
    void emptyStringOriginsFallsBackToLocalhost() {
        List<String> origins = SecurityConfig.parseAllowedOrigins("");
        assertThat(origins).contains("http://localhost:5173", "http://localhost");
        assertThat(origins).doesNotContain("*");
    }

    @Test
    void configuredProductionOriginIsAllowed() {
        List<String> origins = SecurityConfig.parseAllowedOrigins("https://elyqor-frontend.onrender.com");
        assertThat(origins).contains("https://elyqor-frontend.onrender.com");
        assertThat(origins).contains("http://localhost:5173");
        assertThat(origins).doesNotContain("*");
    }

    @Test
    void commaSeparatedOriginsAreParsed() {
        List<String> origins = SecurityConfig.parseAllowedOrigins("https://app.example.com, https://elyqor-frontend.onrender.com");
        assertThat(origins).contains("https://app.example.com", "https://elyqor-frontend.onrender.com");
        assertThat(origins).contains("http://localhost:5173");
        assertThat(origins).doesNotContain("*");
    }

    @Test
    void unknownOriginIsNotInAllowedList() {
        List<String> origins = SecurityConfig.parseAllowedOrigins("https://elyqor-frontend.onrender.com");
        assertThat(origins).doesNotContain("https://evil.example.com");
        assertThat(origins).doesNotContain("*");
    }

    @Test
    void whitespaceAroundCommaSeparatedOriginsIsTrimmed() {
        List<String> origins = SecurityConfig.parseAllowedOrigins("  https://app.example.com , https://elyqor-frontend.onrender.com  ");
        assertThat(origins).contains("https://app.example.com", "https://elyqor-frontend.onrender.com");
    }

    @Test
    void corsConfigurationHasCorrectMethodsAndHeaders() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(SecurityConfig.parseAllowedOrigins("https://elyqor-frontend.onrender.com"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Requested-With"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        assertThat(config.getAllowedOrigins()).contains("https://elyqor-frontend.onrender.com", "http://localhost:5173", "http://localhost");
        assertThat(config.getAllowedOrigins()).doesNotContain("*");
        assertThat(config.getAllowCredentials()).isTrue();
        assertThat(config.getAllowedMethods()).containsExactlyInAnyOrder("GET", "POST", "PUT", "DELETE", "OPTIONS");
        assertThat(config.getAllowedHeaders()).containsExactlyInAnyOrder("Authorization", "Content-Type", "X-Requested-With");
        assertThat(config.getMaxAge()).isEqualTo(3600L);
    }
}
