package com.mockmate.backend.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.exception.BusinessException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Cryptographically verifies Google OpenID Connect ID tokens (RS256 signature via Google JWKS,
 * issuer, audience, expiration, subject, and verified email status).
 */
@Component
public class GoogleTokenVerifier {

    private static final long CLOCK_SKEW_SECONDS = 30;
    private static final long MAX_FUTURE_IAT_SECONDS = 300;

    @FunctionalInterface
    public interface JwksFetcher {
        String fetchJwksJson(String jwksUri) throws Exception;
    }

    public record GoogleIdentity(
            String sub,
            String email,
            boolean emailVerified,
            String name
    ) {}

    private final GoogleOAuthProperties properties;
    private final ObjectMapper objectMapper;
    private final JwksFetcher jwksFetcher;
    private final Clock clock;

    private volatile Map<String, RSAPublicKey> cachedKeys = Map.of();
    private volatile Instant keysExpiresAt = Instant.EPOCH;
    private final Object cacheLock = new Object();

    @Autowired
    public GoogleTokenVerifier(GoogleOAuthProperties properties, ObjectMapper objectMapper) {
        this(properties, objectMapper, defaultJwksFetcher(), Clock.systemUTC());
    }

    public GoogleTokenVerifier(GoogleOAuthProperties properties,
                               ObjectMapper objectMapper,
                               JwksFetcher jwksFetcher,
                               Clock clock) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.jwksFetcher = jwksFetcher;
        this.clock = clock;
    }

    private static JwksFetcher defaultJwksFetcher() {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        return uri -> {
            HttpRequest req = HttpRequest.newBuilder(URI.create(uri))
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();
            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException("Google JWKS endpoint returned HTTP " + resp.statusCode());
            }
            return resp.body();
        };
    }

    public GoogleIdentity verify(String idToken) {
        if (!properties.isConfigured()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Google Sign-In is not configured on this server.",
                    "GOOGLE_OAUTH_NOT_CONFIGURED");
        }
        if (idToken == null || idToken.isBlank()) {
            throw invalidToken("Missing Google identity token");
        }

        String[] parts = idToken.trim().split("\\.");
        if (parts.length != 3 || parts[0].isEmpty() || parts[1].isEmpty() || parts[2].isEmpty()) {
            throw invalidToken("Malformed Google identity token");
        }

        JsonNode header;
        JsonNode payload;
        byte[] signatureBytes;
        try {
            byte[] headerBytes = Base64.getUrlDecoder().decode(parts[0]);
            byte[] payloadBytes = Base64.getUrlDecoder().decode(parts[1]);
            signatureBytes = Base64.getUrlDecoder().decode(parts[2]);
            header = objectMapper.readTree(headerBytes);
            payload = objectMapper.readTree(payloadBytes);
        } catch (Exception e) {
            throw invalidToken("Invalid Google token encoding");
        }

        String alg = header.path("alg").asText("");
        String kid = header.path("kid").asText("");
        if (!"RS256".equals(alg) || kid.isBlank()) {
            throw invalidToken("Unsupported Google token algorithm or missing key ID");
        }

        RSAPublicKey publicKey = resolveKey(kid);
        byte[] signingInput = (parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII);
        try {
            Signature sig = Signature.getInstance("SHA256withRSA");
            sig.initVerify(publicKey);
            sig.update(signingInput);
            if (!sig.verify(signatureBytes)) {
                throw invalidToken("Invalid Google token signature");
            }
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception e) {
            throw invalidToken("Google token signature verification failed");
        }

        String iss = payload.path("iss").asText("");
        if (!properties.getIssuerList().contains(iss)) {
            throw invalidToken("Invalid Google token issuer");
        }

        if (!matchesAudience(payload.get("aud"), properties.getClientId().trim())) {
            throw invalidToken("Invalid Google token audience");
        }

        JsonNode expNode = payload.get("exp");
        if (expNode == null || !expNode.isNumber()) {
            throw invalidToken("Google token missing expiration claim");
        }
        Instant now = clock.instant();
        Instant exp = Instant.ofEpochSecond(expNode.asLong());
        if (!now.minusSeconds(CLOCK_SKEW_SECONDS).isBefore(exp)) {
            throw invalidToken("Google token has expired");
        }

        JsonNode iatNode = payload.get("iat");
        if (iatNode != null && iatNode.isNumber()) {
            Instant iat = Instant.ofEpochSecond(iatNode.asLong());
            if (iat.isAfter(now.plusSeconds(MAX_FUTURE_IAT_SECONDS))) {
                throw invalidToken("Google token issued-at timestamp is invalid");
            }
        }

        String sub = payload.path("sub").asText("").trim();
        String email = payload.path("email").asText("").trim();
        boolean emailVerified = payload.path("email_verified").asBoolean(false);
        String name = payload.path("name").asText("").trim();

        if (sub.isEmpty() || email.isEmpty()) {
            throw invalidToken("Google token missing required identity claims");
        }
        if (!emailVerified) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED,
                    "Google account email address is not verified.",
                    "GOOGLE_EMAIL_NOT_VERIFIED");
        }

        return new GoogleIdentity(sub, email, true, name);
    }

    private boolean matchesAudience(JsonNode audNode, String expectedClientId) {
        if (audNode == null || expectedClientId.isEmpty()) {
            return false;
        }
        if (audNode.isTextual()) {
            return expectedClientId.equals(audNode.asText().trim());
        }
        if (audNode.isArray()) {
            for (JsonNode entry : audNode) {
                if (entry.isTextual() && expectedClientId.equals(entry.asText().trim())) {
                    return true;
                }
            }
        }
        return false;
    }

    private RSAPublicKey resolveKey(String kid) {
        Instant now = clock.instant();
        RSAPublicKey key = cachedKeys.get(kid);
        if (key != null && now.isBefore(keysExpiresAt)) {
            return key;
        }
        synchronized (cacheLock) {
            now = clock.instant();
            key = cachedKeys.get(kid);
            if (key != null && now.isBefore(keysExpiresAt)) {
                return key;
            }
            refreshKeys(now);
            RSAPublicKey refreshed = cachedKeys.get(kid);
            if (refreshed == null) {
                throw invalidToken("Unknown Google signing key ID");
            }
            return refreshed;
        }
    }

    private void refreshKeys(Instant now) {
        try {
            String rawJson = jwksFetcher.fetchJwksJson(properties.getJwksUri());
            JsonNode root = objectMapper.readTree(rawJson);
            JsonNode keysNode = root.get("keys");
            if (keysNode == null || !keysNode.isArray()) {
                throw new IllegalStateException("Malformed JWKS response from Google");
            }
            Map<String, RSAPublicKey> nextMap = new ConcurrentHashMap<>();
            KeyFactory keyFactory = KeyFactory.getInstance("RSA");
            for (JsonNode jwk : keysNode) {
                if (!"RSA".equals(jwk.path("kty").asText())) {
                    continue;
                }
                String keyId = jwk.path("kid").asText("");
                String modB64 = jwk.path("n").asText("");
                String expB64 = jwk.path("e").asText("");
                if (keyId.isEmpty() || modB64.isEmpty() || expB64.isEmpty()) {
                    continue;
                }
                BigInteger modulus = new BigInteger(1, Base64.getUrlDecoder().decode(modB64));
                BigInteger exponent = new BigInteger(1, Base64.getUrlDecoder().decode(expB64));
                RSAPublicKey rsaKey = (RSAPublicKey) keyFactory.generatePublic(new RSAPublicKeySpec(modulus, exponent));
                nextMap.put(keyId, rsaKey);
            }
            this.cachedKeys = Map.copyOf(nextMap);
            this.keysExpiresAt = now.plusSeconds(Math.max(30, properties.getJwksCacheTtlSeconds()));
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception e) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to verify Google Sign-In credentials right now. Please try again.",
                    "GOOGLE_JWKS_UNAVAILABLE");
        }
    }

    private static BusinessException invalidToken(String message) {
        return new BusinessException(HttpStatus.UNAUTHORIZED, message, "INVALID_GOOGLE_TOKEN");
    }
}
