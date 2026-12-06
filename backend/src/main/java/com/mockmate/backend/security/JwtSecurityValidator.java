package com.mockmate.backend.security;

import io.jsonwebtoken.io.Decoders;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.stereotype.Component;

/**
 * Validates JWT security configuration at application startup.
 *
 * <p>In production ({@code APP_ENV=production}), the default weak JWT secret is
 * rejected with a startup failure to prevent deployment with insecure credentials.
 * In development, the default is allowed but a warning is logged.
 *
 * <p>The default secret {@code QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=}
 * decodes to 44 bytes of the ASCII character 'A' and meets the minimum length
 * requirement but is cryptographically weak and must not be used in production.
 */
@Component
public class JwtSecurityValidator implements ApplicationListener<ApplicationReadyEvent> {

    private static final String WEAK_DEFAULT_SECRET =
            "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=";

    private static final String WEAK_DEFAULT_INTERNAL_KEY = "dev-internal-key-change-me";

    @Value("${security.jwt.secret}")
    private String jwtSecret;

    @Value("${ai.service.internal-key}")
    private String aiInternalKey;

    @Value("${app.env:development}")
    private String appEnv;

    @Override
    public void onApplicationEvent(ApplicationReadyEvent event) {
        byte[] keyBytes = Decoders.BASE64.decode(jwtSecret);

        // Validate minimum length (already enforced by JwtUtil, but check here too)
        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                    "JWT secret must decode to at least 256 bits (32 bytes); current key decodes to "
                            + keyBytes.length + " bytes");
        }

        // In production, reject the weak default secret
        if ("production".equalsIgnoreCase(appEnv)
                && jwtSecret.trim().equals(WEAK_DEFAULT_SECRET)) {
            throw new IllegalStateException(
                    "INSECURE JWT SECRET: The default JWT secret must not be used in production. "
                            + "Set the JWT_SECRET environment variable to a strong, randomly generated "
                            + "base64-encoded value (at least 256 bits / 32 bytes).");
        }

        // In production, require AI_INTERNAL_KEY to be set and not use the default
        if ("production".equalsIgnoreCase(appEnv)) {
            if (aiInternalKey == null || aiInternalKey.isBlank()) {
                throw new IllegalStateException(
                        "AI_INTERNAL_KEY is required in production. "
                                + "Set it to a strong random value shared between backend and AI service.");
            }
            if (aiInternalKey.trim().equals(WEAK_DEFAULT_INTERNAL_KEY)) {
                throw new IllegalStateException(
                        "INSECURE AI INTERNAL KEY: The default AI internal key must not be used in production. "
                                + "Set the AI_INTERNAL_KEY environment variable to a strong random value.");
            }
        }

        // In development, warn if the weak defaults are in use
        if (!"production".equalsIgnoreCase(appEnv)) {
            if (jwtSecret.trim().equals(WEAK_DEFAULT_SECRET)) {
                System.err.println(
                        "WARNING: Using default weak JWT secret. This is acceptable for local development "
                                + "only. Set JWT_SECRET to a strong value before deploying to production.");
            }
            if (aiInternalKey.trim().equals(WEAK_DEFAULT_INTERNAL_KEY)) {
                System.err.println(
                        "WARNING: Using default weak AI internal key. This is acceptable for local development "
                                + "only. Set AI_INTERNAL_KEY to a strong value before deploying to production.");
            }
        }
    }
}
