package com.mockmate.backend.service;

import com.mockmate.backend.dto.AuthDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.repository.UserRepository;
import com.mockmate.backend.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthDto.AuthResponse register(AuthDto.RegisterRequest request) {
        throw new com.mockmate.backend.exception.BusinessException(
                org.springframework.http.HttpStatus.FORBIDDEN,
                "Email and password registration is temporarily unavailable. Please sign in with Google to create an account.",
                "REGISTRATION_DISABLED");
    }

    public AuthDto.AuthResponse login(AuthDto.LoginRequest request) {
        String normalizedEmail = request.getEmail().trim();
        userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(existing -> {
            if (existing.getPasswordHash() == null || existing.getPasswordHash().isBlank()) {
                throw new org.springframework.security.authentication.BadCredentialsException("Invalid email or password");
            }
        });
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword()));
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
        if (!user.isActive()) {
            throw new com.mockmate.backend.exception.BusinessException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Account is deactivated", "ACCOUNT_INACTIVE");
        }
        String token = jwtService.generateToken(org.springframework.security.core.userdetails.User
                .withUsername(user.getEmail()).password(user.getPasswordHash())
                .authorities(user.getAuthorities()).build());
        return new AuthDto.AuthResponse(user.getId().toString(), token, user.getEmail(), user.getFullName());
    }

    public User getUserByEmail(String email) {
        return userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new com.mockmate.backend.exception.ResourceNotFoundException("User", "email", email));
    }

    public User getUserById(java.util.UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new com.mockmate.backend.exception.ResourceNotFoundException("User", "id", id));
    }
}
