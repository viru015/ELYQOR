package com.mockmate.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.util.Base64;
import java.util.Date;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * Regression tests for JWT token generation, validation, and expiration.
 * Covers missing, malformed, and expired token scenarios.
 */
class JwtUtilTest {

    private static final String VALID_SECRET_BASE64 =
            "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE="
            + "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=";

    @Test
    void generatesAndValidatesToken() {
        JwtUtil jwtUtil = new JwtUtil(VALID_SECRET_BASE64, 3600L);

        UserDetails userDetails = User.withUsername("user@example.com")
                .password("password")
                .roles("USER")
                .build();

        String token = jwtUtil.generateToken(userDetails);

        assertThat(token).isNotBlank();
        assertThat(jwtUtil.extractUsername(token)).isEqualTo("user@example.com");
        assertThat(jwtUtil.isTokenValid(token, userDetails)).isTrue();
    }

    @Test
    void rejectsExpiredToken() {
        JwtUtil jwtUtil = new JwtUtil(VALID_SECRET_BASE64, 0L);

        UserDetails userDetails = User.withUsername("user@example.com")
                .password("password")
                .roles("USER")
                .build();

        String token = jwtUtil.generateToken(userDetails);

        // Token expires immediately (0 second expiration)
        assertThatThrownBy(() -> jwtUtil.isTokenValid(token, userDetails))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void rejectsTokenWithWrongSecret() {
        JwtUtil jwtUtil = new JwtUtil(VALID_SECRET_BASE64, 3600L);

        UserDetails userDetails = User.withUsername("user@example.com")
                .password("password")
                .roles("USER")
                .build();

        String token = jwtUtil.generateToken(userDetails);

        JwtUtil otherUtil = new JwtUtil(
                "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=", 3600L);

        assertThatThrownBy(() -> otherUtil.isTokenValid(token, userDetails))
                .isInstanceOf(io.jsonwebtoken.SignatureException.class);
    }

    @Test
    void rejectsMalformedToken() {
        JwtUtil jwtUtil = new JwtUtil(VALID_SECRET_BASE64, 3600L);

        assertThatThrownBy(() -> jwtUtil.extractUsername("not-a-jwt-token"))
                .isInstanceOf(io.jsonwebtoken.MalformedJwtException.class);
    }

    @Test
    void rejectsEmptyToken() {
        JwtUtil jwtUtil = new JwtUtil(VALID_SECRET_BASE64, 3600L);

        assertThatThrownBy(() -> jwtUtil.extractUsername(""))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void requiresMinimumKeyLength() {
        // 16 bytes = 128 bits, below the 256-bit minimum
        String shortSecret = Base64.getEncoder()
                .encodeToString(new byte[16]);

        assertThatThrownBy(() -> new JwtUtil(shortSecret, 3600L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("256 bits");
    }

    @Test
    void acceptsExactly32ByteKey() {
        String exactly32Bytes = Base64.getEncoder().encodeToString(new byte[32]);

        new JwtUtil(exactly32Bytes, 3600L);
    }
}
