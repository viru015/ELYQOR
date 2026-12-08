package com.mockmate.backend.service;

import com.mockmate.backend.dto.AuthDto;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.repository.UserRepository;
import com.mockmate.backend.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock AuthenticationManager authenticationManager;
    @Mock JwtService jwtService;
    @InjectMocks UserService userService;

    private AuthDto.RegisterRequest request;

    @BeforeEach
    void setUp() {
        request = new AuthDto.RegisterRequest();
        request.setEmail("alice@example.com");
        request.setPassword("password123");
        request.setFullName("Alice");
    }

    @Test
    void registerIsTemporarilyDisabledAndCreatesNoUser() {
        assertThatThrownBy(() -> userService.register(request))
                .isInstanceOf(com.mockmate.backend.exception.BusinessException.class)
                .satisfies(ex -> {
                    var be = (com.mockmate.backend.exception.BusinessException) ex;
                    assertThat(be.getStatusCode()).isEqualTo(org.springframework.http.HttpStatus.FORBIDDEN);
                    assertThat(be.getErrorCode()).isEqualTo("REGISTRATION_DISABLED");
                    assertThat(be.getReason()).containsIgnoringCase("Google");
                });
        verifyNoInteractions(userRepository, passwordEncoder, authenticationManager, jwtService);
    }

    @Test
    void passwordLoginRejectsGoogleOnlyAccountWithoutPasswordHash() {
        User googleOnly = new User("google@example.com", null, "Google User");
        googleOnly.setAuthProvider("GOOGLE");
        when(userRepository.findByEmailIgnoreCase("google@example.com")).thenReturn(Optional.of(googleOnly));

        AuthDto.LoginRequest loginReq = new AuthDto.LoginRequest();
        loginReq.setEmail("google@example.com");
        loginReq.setPassword("any-password");

        assertThatThrownBy(() -> userService.login(loginReq))
                .isInstanceOf(org.springframework.security.authentication.BadCredentialsException.class);
        verify(authenticationManager, never()).authenticate(any());
    }

    @Test
    void passwordLoginTrimsAndLooksUpEmailCaseInsensitively() {
        User existing = new User("alice@example.com", "hashed", "Alice");
        existing.setId(UUID.fromString("11111111-1111-1111-1111-111111111111"));
        existing.setActive(true);

        when(userRepository.findByEmailIgnoreCase("Alice@Example.com")).thenReturn(Optional.of(existing));
        when(jwtService.generateToken(any())).thenReturn("jwt-case-ok");

        AuthDto.LoginRequest loginReq = new AuthDto.LoginRequest();
        loginReq.setEmail("  Alice@Example.com ");
        loginReq.setPassword("password123");

        AuthDto.AuthResponse res = userService.login(loginReq);
        assertThat(res.getToken()).isEqualTo("jwt-case-ok");
        assertThat(res.getEmail()).isEqualTo("alice@example.com");
        verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
    }

    @Test
    void passwordLoginStillWorksForExistingLocalAccountWithoutMutatingEmailVerified() {
        User existing = new User("existing@example.com", "$2a$12$hash", "Existing User");
        existing.setId(UUID.fromString("22222222-2222-2222-2222-222222222222"));
        existing.setActive(true);
        existing.setEmailVerified(false);

        when(userRepository.findByEmailIgnoreCase("existing@example.com")).thenReturn(Optional.of(existing));
        when(jwtService.generateToken(any())).thenReturn("jwt-existing");

        AuthDto.LoginRequest loginReq = new AuthDto.LoginRequest();
        loginReq.setEmail("existing@example.com");
        loginReq.setPassword("secret123");

        AuthDto.AuthResponse res = userService.login(loginReq);
        assertThat(res.getToken()).isEqualTo("jwt-existing");
        assertThat(res.getEmail()).isEqualTo("existing@example.com");
        assertThat(existing.isEmailVerified()).isFalse();
        verify(userRepository, never()).save(any(User.class));
    }
}
