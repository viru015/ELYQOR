package com.mockmate.backend.service;

import com.mockmate.backend.dto.AuthDto;
import com.mockmate.backend.entity.Profile;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.exception.BusinessException;
import com.mockmate.backend.repository.ProfileRepository;
import com.mockmate.backend.repository.UserRepository;
import com.mockmate.backend.security.GoogleOAuthProperties;
import com.mockmate.backend.security.GoogleTokenVerifier;
import com.mockmate.backend.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GoogleAuthServiceTest {

    @Mock GoogleTokenVerifier tokenVerifier;
    @Mock UserRepository userRepository;
    @Mock ProfileRepository profileRepository;
    @Mock JwtService jwtService;
    @Mock GoogleAuthService.AuthorizationCodeExchanger codeExchanger;

    private GoogleOAuthProperties properties;
    private GoogleAuthService googleAuthService;

    @BeforeEach
    void setUp() {
        properties = new GoogleOAuthProperties();
        properties.setClientId("client-id-123.apps.googleusercontent.com");
        properties.setAllowedRedirectUris("http://localhost:5173/login,http://localhost/login");
        googleAuthService = new GoogleAuthService(
                properties, tokenVerifier, userRepository, profileRepository, jwtService, codeExchanger
        );
    }

    @Test
    void createsNewGoogleUserAndProfileAndIssuesJwt() {
        when(tokenVerifier.verify("valid-id-token")).thenReturn(
                new GoogleTokenVerifier.GoogleIdentity("sub-new", "newuser@gmail.com", true, "New User")
        );
        when(userRepository.findByGoogleSub("sub-new")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("newuser@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"));
            return u;
        });
        when(profileRepository.save(any(Profile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateToken(any())).thenReturn("jwt-google-new");

        AuthDto.GoogleAuthRequest req = new AuthDto.GoogleAuthRequest();
        req.setIdToken("valid-id-token");

        AuthDto.AuthResponse res = googleAuthService.authenticateWithGoogle(req);

        assertThat(res.getToken()).isEqualTo("jwt-google-new");
        assertThat(res.getEmail()).isEqualTo("newuser@gmail.com");
        assertThat(res.getFullName()).isEqualTo("New User");
        assertThat(res.isNewUser()).isTrue();
        verify(profileRepository).save(any(Profile.class));
    }

    @Test
    void retrievesExistingGoogleUserWithoutCreatingDuplicate() {
        User existing = new User("returning@gmail.com", null, "Returning User");
        existing.setId(UUID.fromString("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"));
        existing.setAuthProvider("GOOGLE");
        existing.setGoogleSub("sub-return");
        existing.setEmailVerified(true);

        when(tokenVerifier.verify("valid-id-token")).thenReturn(
                new GoogleTokenVerifier.GoogleIdentity("sub-return", "returning@gmail.com", true, "Returning User")
        );
        when(userRepository.findByGoogleSub("sub-return")).thenReturn(Optional.of(existing));
        when(jwtService.generateToken(any())).thenReturn("jwt-google-return");

        AuthDto.GoogleAuthRequest req = new AuthDto.GoogleAuthRequest();
        req.setIdToken("valid-id-token");

        AuthDto.AuthResponse res = googleAuthService.authenticateWithGoogle(req);

        assertThat(res.getId()).isEqualTo("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
        assertThat(res.getToken()).isEqualTo("jwt-google-return");
        assertThat(res.isNewUser()).isFalse();
        verify(userRepository, never()).save(any());
        verify(profileRepository, never()).save(any());
    }

    @Test
    void safelyLinksExistingLocalUserWithMatchingVerifiedEmail() {
        User localUser = new User("alice@example.com", "bcrypt-hash", "Alice Local");
        localUser.setId(UUID.fromString("cccccccc-cccc-cccc-cccc-cccccccccccc"));
        localUser.setAuthProvider("LOCAL");

        when(tokenVerifier.verify("valid-id-token")).thenReturn(
                new GoogleTokenVerifier.GoogleIdentity("sub-alice", "Alice@Example.com", true, "Alice G")
        );
        when(userRepository.findByGoogleSub("sub-alice")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("alice@example.com")).thenReturn(Optional.of(localUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateToken(any())).thenReturn("jwt-linked");

        AuthDto.GoogleAuthRequest req = new AuthDto.GoogleAuthRequest();
        req.setIdToken("valid-id-token");

        AuthDto.AuthResponse res = googleAuthService.authenticateWithGoogle(req);

        assertThat(res.getId()).isEqualTo("cccccccc-cccc-cccc-cccc-cccccccccccc");
        assertThat(res.getToken()).isEqualTo("jwt-linked");
        assertThat(res.isNewUser()).isFalse();
        assertThat(localUser.getGoogleSub()).isEqualTo("sub-alice");
        assertThat(localUser.getAuthProvider()).isEqualTo("LINKED");
        assertThat(localUser.getPasswordHash()).isEqualTo("bcrypt-hash");
    }

    @Test
    void exchangesAuthorizationCodeWithAllowedRedirectUri() {
        User returning = new User("pkce@gmail.com", null, "PKCE User");
        returning.setId(UUID.fromString("dddddddd-dddd-dddd-dddd-dddddddddddd"));
        returning.setGoogleSub("sub-pkce");

        when(codeExchanger.exchangeCodeForIdToken("auth-code-1", "http://localhost:5173/login", "verifier-1"))
                .thenReturn("exchanged-id-token");
        when(tokenVerifier.verify("exchanged-id-token")).thenReturn(
                new GoogleTokenVerifier.GoogleIdentity("sub-pkce", "pkce@gmail.com", true, "PKCE User")
        );
        when(userRepository.findByGoogleSub("sub-pkce")).thenReturn(Optional.of(returning));
        when(jwtService.generateToken(any())).thenReturn("jwt-pkce");

        AuthDto.GoogleAuthRequest req = new AuthDto.GoogleAuthRequest();
        req.setCode("auth-code-1");
        req.setRedirectUri("http://localhost:5173/login");
        req.setCodeVerifier("verifier-1");

        AuthDto.AuthResponse res = googleAuthService.authenticateWithGoogle(req);
        assertThat(res.getToken()).isEqualTo("jwt-pkce");

        AuthDto.GoogleAuthRequest evilReq = new AuthDto.GoogleAuthRequest();
        evilReq.setCode("auth-code-1");
        evilReq.setRedirectUri("https://evil.example.com/callback");
        assertThatThrownBy(() -> googleAuthService.authenticateWithGoogle(evilReq))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("redirect URI");
    }

    @Test
    void rejectsWhenGoogleClientNotConfigured() {
        properties.setClientId("");
        AuthDto.OAuthConfigResponse cfg = googleAuthService.getPublicConfig();
        assertThat(cfg.google().enabled()).isFalse();
        assertThat(cfg.google().clientId()).isEmpty();

        AuthDto.GoogleAuthRequest req = new AuthDto.GoogleAuthRequest();
        req.setIdToken("any");
        assertThatThrownBy(() -> googleAuthService.authenticateWithGoogle(req))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }
}
