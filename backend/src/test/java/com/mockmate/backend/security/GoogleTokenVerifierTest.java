package com.mockmate.backend.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.exception.BusinessException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.interfaces.RSAPublicKey;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GoogleTokenVerifierTest {

    private static final String CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";
    private static final Instant FIXED_NOW = Instant.parse("2026-12-06T12:00:00Z");

    private final ObjectMapper mapper = new ObjectMapper();
    private KeyPair trustedKeyPair;
    private KeyPair attackerKeyPair;
    private GoogleOAuthProperties properties;
    private GoogleTokenVerifier verifier;

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        trustedKeyPair = gen.generateKeyPair();
        attackerKeyPair = gen.generateKeyPair();

        properties = new GoogleOAuthProperties();
        properties.setClientId(CLIENT_ID);

        RSAPublicKey pub = (RSAPublicKey) trustedKeyPair.getPublic();
        String jwksJson = mapper.writeValueAsString(Map.of(
                "keys", List.of(Map.of(
                        "kty", "RSA",
                        "alg", "RS256",
                        "kid", "kid-1",
                        "n", unsignedBase64Url(pub.getModulus()),
                        "e", unsignedBase64Url(pub.getPublicExponent())
                ))
        ));

        verifier = new GoogleTokenVerifier(
                properties,
                mapper,
                uri -> jwksJson,
                Clock.fixed(FIXED_NOW, ZoneOffset.UTC)
        );
    }

    @Test
    void acceptsValidSignedGoogleIdToken() throws Exception {
        String token = signJwt(
                Map.of("alg", "RS256", "kid", "kid-1", "typ", "JWT"),
                baseClaims(FIXED_NOW.plusSeconds(3600).getEpochSecond(), CLIENT_ID, "https://accounts.google.com", true),
                trustedKeyPair.getPrivate()
        );

        GoogleTokenVerifier.GoogleIdentity identity = verifier.verify(token);

        assertThat(identity.sub()).isEqualTo("google-sub-123");
        assertThat(identity.email()).isEqualTo("candidate@gmail.com");
        assertThat(identity.emailVerified()).isTrue();
        assertThat(identity.name()).isEqualTo("Jordan Candidate");
    }

    @Test
    void rejectsTokenWithInvalidSignature() throws Exception {
        String token = signJwt(
                Map.of("alg", "RS256", "kid", "kid-1"),
                baseClaims(FIXED_NOW.plusSeconds(3600).getEpochSecond(), CLIENT_ID, "https://accounts.google.com", true),
                attackerKeyPair.getPrivate()
        );

        assertThatThrownBy(() -> verifier.verify(token))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void rejectsExpiredToken() throws Exception {
        String token = signJwt(
                Map.of("alg", "RS256", "kid", "kid-1"),
                baseClaims(FIXED_NOW.minusSeconds(120).getEpochSecond(), CLIENT_ID, "https://accounts.google.com", true),
                trustedKeyPair.getPrivate()
        );

        assertThatThrownBy(() -> verifier.verify(token))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("expired")
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void rejectsTokenWithWrongAudience() throws Exception {
        String token = signJwt(
                Map.of("alg", "RS256", "kid", "kid-1"),
                baseClaims(FIXED_NOW.plusSeconds(3600).getEpochSecond(), "other-client-id.apps.googleusercontent.com",
                        "https://accounts.google.com", true),
                trustedKeyPair.getPrivate()
        );

        assertThatThrownBy(() -> verifier.verify(token))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("audience")
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void rejectsTokenWithWrongIssuerOrUnverifiedEmail() throws Exception {
        String badIssuer = signJwt(
                Map.of("alg", "RS256", "kid", "kid-1"),
                baseClaims(FIXED_NOW.plusSeconds(3600).getEpochSecond(), CLIENT_ID, "https://evil.example.com", true),
                trustedKeyPair.getPrivate()
        );
        assertThatThrownBy(() -> verifier.verify(badIssuer))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("issuer");

        String unverifiedEmail = signJwt(
                Map.of("alg", "RS256", "kid", "kid-1"),
                baseClaims(FIXED_NOW.plusSeconds(3600).getEpochSecond(), CLIENT_ID, "https://accounts.google.com", false),
                trustedKeyPair.getPrivate()
        );
        assertThatThrownBy(() -> verifier.verify(unverifiedEmail))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("verified");
    }

    private Map<String, Object> baseClaims(long exp, String aud, String iss, boolean emailVerified) {
        Map<String, Object> claims = new LinkedHashMap<>();
        claims.put("iss", iss);
        claims.put("aud", aud);
        claims.put("sub", "google-sub-123");
        claims.put("email", "candidate@gmail.com");
        claims.put("email_verified", emailVerified);
        claims.put("name", "Jordan Candidate");
        claims.put("iat", FIXED_NOW.minusSeconds(10).getEpochSecond());
        claims.put("exp", exp);
        return claims;
    }

    private String signJwt(Map<String, Object> header, Map<String, Object> payload, PrivateKey key) throws Exception {
        Base64.Encoder urlEnc = Base64.getUrlEncoder().withoutPadding();
        String h = urlEnc.encodeToString(mapper.writeValueAsBytes(header));
        String p = urlEnc.encodeToString(mapper.writeValueAsBytes(payload));
        String input = h + "." + p;

        Signature signer = Signature.getInstance("SHA256withRSA");
        signer.initSign(key);
        signer.update(input.getBytes(StandardCharsets.US_ASCII));
        String s = urlEnc.encodeToString(signer.sign());
        return input + "." + s;
    }

    private static String unsignedBase64Url(BigInteger value) {
        byte[] raw = value.toByteArray();
        if (raw.length > 1 && raw[0] == 0) {
            byte[] trimmed = new byte[raw.length - 1];
            System.arraycopy(raw, 1, trimmed, 0, trimmed.length);
            raw = trimmed;
        }
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }
}
