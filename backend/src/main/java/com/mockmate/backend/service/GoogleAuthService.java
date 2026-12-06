package com.mockmate.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.AuthDto;
import com.mockmate.backend.entity.Profile;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.exception.BusinessException;
import com.mockmate.backend.repository.ProfileRepository;
import com.mockmate.backend.repository.UserRepository;
import com.mockmate.backend.security.GoogleOAuthProperties;
import com.mockmate.backend.security.GoogleTokenVerifier;
import com.mockmate.backend.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.Map;

/**
 * Handles Google OAuth 2.0 / OpenID Connect authentication, secure token/code exchange,
 * duplicate-free account linking, and MockMate JWT issuance.
 */
@Service
public class GoogleAuthService {

    private static final Logger log = LoggerFactory.getLogger(GoogleAuthService.class);

    @FunctionalInterface
    public interface AuthorizationCodeExchanger {
        String exchangeCodeForIdToken(String code, String redirectUri, String codeVerifier);
    }

    private final GoogleOAuthProperties properties;
    private final GoogleTokenVerifier tokenVerifier;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final JwtService jwtService;
    private final AuthorizationCodeExchanger codeExchanger;

    @Autowired
    public GoogleAuthService(GoogleOAuthProperties properties,
                             GoogleTokenVerifier tokenVerifier,
                             UserRepository userRepository,
                             ProfileRepository profileRepository,
                             JwtService jwtService,
                             ObjectMapper objectMapper) {
        this(
                properties,
                tokenVerifier,
                userRepository,
                profileRepository,
                jwtService,
                defaultCodeExchanger(properties, objectMapper)
        );
    }

    public GoogleAuthService(GoogleOAuthProperties properties,
                             GoogleTokenVerifier tokenVerifier,
                             UserRepository userRepository,
                             ProfileRepository profileRepository,
                             JwtService jwtService,
                             AuthorizationCodeExchanger codeExchanger) {
        this.properties = properties;
        this.tokenVerifier = tokenVerifier;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.jwtService = jwtService;
        this.codeExchanger = codeExchanger;
    }

    private static AuthorizationCodeExchanger defaultCodeExchanger(GoogleOAuthProperties props, ObjectMapper mapper) {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        return (code, redirectUri, codeVerifier) -> {
            Map<String, String> params = new java.util.LinkedHashMap<>();
            params.put("grant_type", "authorization_code");
            params.put("code", code);
            params.put("client_id", props.getClientId());
            if (props.getClientSecret() != null && !props.getClientSecret().isBlank()) {
                params.put("client_secret", props.getClientSecret());
            }
            params.put("redirect_uri", redirectUri);
            if (codeVerifier != null && !codeVerifier.isBlank()) {
                params.put("code_verifier", codeVerifier);
            }
            String form = params.entrySet().stream()
                    .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8)
                            + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                    .collect(Collectors.joining("&"));

            HttpRequest req = HttpRequest.newBuilder(URI.create(props.getTokenUri()))
                    .timeout(Duration.ofSeconds(12))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();
            try {
                HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                JsonNode json = mapper.readTree(resp.body());
                if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                    log.warn("Google token exchange rejected request with status {}", resp.statusCode());
                    throw new BusinessException(HttpStatus.UNAUTHORIZED,
                            "Google authentication failed or authorization code expired. Please try again.",
                            "GOOGLE_AUTH_FAILED");
                }
                String idToken = json.path("id_token").asText("");
                if (idToken.isBlank()) {
                    throw new BusinessException(HttpStatus.UNAUTHORIZED,
                            "Google authentication did not return a valid identity token.",
                            "GOOGLE_AUTH_FAILED");
                }
                return idToken;
            } catch (BusinessException ex) {
                throw ex;
            } catch (Exception e) {
                log.warn("Google OAuth token exchange communication error: {}", e.getMessage());
                throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Unable to reach Google authentication servers right now. Please try again.",
                        "GOOGLE_AUTH_UNAVAILABLE");
            }
        };
    }

    public AuthDto.OAuthConfigResponse getPublicConfig() {
        boolean configured = properties.isConfigured();
        String clientId = configured ? properties.getClientId().trim() : "";
        String message = configured
                ? "Google Sign-In ready"
                : "Google Sign-In requires GOOGLE_CLIENT_ID to be configured on the backend.";
        return new AuthDto.OAuthConfigResponse(
                new AuthDto.GoogleOAuthProviderConfig(configured, configured, clientId, message)
        );
    }

    @Transactional
    public AuthDto.AuthResponse authenticateWithGoogle(AuthDto.GoogleAuthRequest request) {
        if (!properties.isConfigured()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Google Sign-In is not configured on this server.",
                    "GOOGLE_OAUTH_NOT_CONFIGURED");
        }

        String idToken = request.getIdToken() != null ? request.getIdToken().trim() : "";
        if (idToken.isEmpty()) {
            String code = request.getCode() != null ? request.getCode().trim() : "";
            String redirectUri = resolveAndValidateRedirectUri(request.getRedirectUri());
            String codeVerifier = request.getCodeVerifier() != null ? request.getCodeVerifier().trim() : "";
            if (code.isEmpty()) {
                throw new BusinessException(HttpStatus.BAD_REQUEST,
                        "Google authorization code or identity token is required.",
                        "MISSING_GOOGLE_CREDENTIALS");
            }
            idToken = codeExchanger.exchangeCodeForIdToken(code, redirectUri, codeVerifier);
        }

        GoogleTokenVerifier.GoogleIdentity identity = tokenVerifier.verify(idToken);
        String normalizedEmail = identity.email().trim().toLowerCase(Locale.ROOT);
        String resolvedName = !identity.name().isBlank()
                ? identity.name()
                : normalizedEmail.substring(0, normalizedEmail.indexOf('@'));

        boolean isNewUser = false;
        User user = findExistingUser(identity.sub(), normalizedEmail).orElse(null);

        if (user != null) {
            if (!user.isActive()) {
                throw new BusinessException(HttpStatus.FORBIDDEN,
                        "Account is deactivated",
                        "ACCOUNT_INACTIVE");
            }
            if (user.getGoogleSub() != null && !user.getGoogleSub().equals(identity.sub())) {
                throw new BusinessException(HttpStatus.CONFLICT,
                        "This email is already linked to a different Google account.",
                        "GOOGLE_SUBJECT_MISMATCH");
            }
            if (user.getGoogleSub() == null) {
                user.setGoogleSub(identity.sub());
                user.setEmailVerified(true);
                if (user.getAuthProvider() == null || "LOCAL".equalsIgnoreCase(user.getAuthProvider())) {
                    user.setAuthProvider(user.getPasswordHash() != null ? "LINKED" : "GOOGLE");
                }
                user = userRepository.save(user);
                log.info("Linked Google Sign-In to existing user account {}", user.getId());
            }
        } else {
            isNewUser = true;
            user = new User();
            user.setEmail(normalizedEmail);
            user.setFullName(resolvedName);
            user.setPasswordHash(null);
            user.setAuthProvider("GOOGLE");
            user.setGoogleSub(identity.sub());
            user.setEmailVerified(true);
            user = userRepository.save(user);

            Profile profile = new Profile();
            profile.setUser(user);
            profileRepository.save(profile);
            log.info("Created new Google Sign-In user account {}", user.getId());
        }

        String token = jwtService.generateToken(org.springframework.security.core.userdetails.User
                .withUsername(user.getEmail())
                .password(user.getPasswordHash() != null ? user.getPasswordHash() : "")
                .authorities(user.getAuthorities())
                .build());

        AuthDto.AuthResponse response = new AuthDto.AuthResponse(
                user.getId().toString(),
                token,
                user.getEmail(),
                user.getFullName()
        );
        response.setNewUser(isNewUser);
        return response;
    }

    private Optional<User> findExistingUser(String googleSub, String normalizedEmail) {
        Optional<User> bySub = userRepository.findByGoogleSub(googleSub);
        if (bySub.isPresent()) {
            return bySub;
        }
        return userRepository.findByEmailIgnoreCase(normalizedEmail);
    }

    private String resolveAndValidateRedirectUri(String candidate) {
        String resolved = (candidate != null && !candidate.isBlank())
                ? candidate.trim()
                : (properties.getRedirectUri() != null ? properties.getRedirectUri().trim() : "");
        if (resolved.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Missing OAuth redirect URI.",
                    "INVALID_REDIRECT_URI");
        }
        boolean allowed = properties.getAllowedRedirectUriList().contains(resolved)
                || (properties.getRedirectUri() != null && properties.getRedirectUri().trim().equals(resolved));
        if (!allowed) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "OAuth redirect URI is not allowed.",
                    "INVALID_REDIRECT_URI");
        }
        return resolved;
    }
}
