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
    void registerSuccess() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed");
        User saved = new User("alice@example.com", "hashed", "Alice");
        saved.setId(UUID.fromString("11111111-1111-1111-1111-111111111111"));
        when(userRepository.save(any(User.class))).thenReturn(saved);
        when(jwtService.generateToken(any())).thenReturn("token-abc");

        AuthDto.AuthResponse res = userService.register(request);

        assertThat(res.getToken()).isEqualTo("token-abc");
        assertThat(res.getEmail()).isEqualTo("alice@example.com");
        verify(userRepository).save(any(User.class));
    }

    @Test
    void registerDuplicateEmail() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);
        assertThatThrownBy(() -> userService.register(request))
                .isInstanceOf(com.mockmate.backend.exception.BusinessException.class);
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
}
