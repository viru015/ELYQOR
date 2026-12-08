package com.mockmate.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mockmate.backend.entity.User;
import com.mockmate.backend.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * Regression tests for JwtFilter authentication behavior.
 * Covers missing, malformed, and expired token scenarios.
 */
class JwtFilterTest {

    private JwtFilter filter;
    private JwtUtil jwtUtil;
    private UserRepository userRepository;
    private HttpServletRequest request;
    private HttpServletResponse response;
    private FilterChain filterChain;

    @BeforeEach
    void setUp() {
        jwtUtil = org.mockito.Mockito.mock(JwtUtil.class);
        userRepository = org.mockito.Mockito.mock(UserRepository.class);
        request = org.mockito.Mockito.mock(HttpServletRequest.class);
        response = org.mockito.Mockito.mock(HttpServletResponse.class);
        filterChain = org.mockito.Mockito.mock(FilterChain.class);

        filter = new JwtFilter(jwtUtil, userRepository);

        SecurityContextHolder.clearContext();
    }

    @Test
    void noAuthorizationHeaderPassesThrough() throws Exception {
        when(request.getHeader("Authorization")).thenReturn(null);

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain, times(1)).doFilter(request, response);
        verify(response, never()).sendError(org.mockito.ArgumentMatchers.anyInt(), anyString());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void invalidBearerTokenReturns401() throws Exception {
        when(request.getHeader("Authorization")).thenReturn("Bearer invalid.token.here");
        when(jwtUtil.extractUsername("invalid.token.here"))
                .thenThrow(new io.jsonwebtoken.MalformedJwtException("malformed"));

        filter.doFilterInternal(request, response, filterChain);

        verify(response, times(1)).sendError(eq(401), eq("Invalid or expired token."));
        verify(filterChain, never()).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void tokenIsTokenValidFalseReturns401() throws Exception {
        when(request.getHeader("Authorization")).thenReturn("Bearer valid.but.invalid");
        when(jwtUtil.extractUsername("valid.but.invalid")).thenReturn("user@example.com");
        when(jwtUtil.isTokenValid(eq("valid.but.invalid"), org.mockito.ArgumentMatchers.any()))
                .thenReturn(false);

        filter.doFilterInternal(request, response, filterChain);

        verify(response, times(1)).sendError(eq(401), eq("Invalid or expired token."));
        verify(filterChain, never()).doFilter(request, response);
    }

    @Test
    void validTokenSetsAuthentication() throws Exception {
        when(request.getHeader("Authorization")).thenReturn("Bearer valid.token");
        when(jwtUtil.extractUsername("valid.token")).thenReturn("user@example.com");

        User user = new User();
        user.setId(java.util.UUID.randomUUID());
        user.setEmail("user@example.com");
        user.setPasswordHash("hash");
        user.setActive(true);
        user.setRole("USER");

        when(userRepository.findByEmailIgnoreCase("user@example.com")).thenReturn(
                java.util.Optional.of(user));
        when(jwtUtil.isTokenValid(org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.any())).thenReturn(true);

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain, times(1)).doFilter(request, response);
        verify(response, never()).sendError(org.mockito.ArgumentMatchers.anyInt(), anyString());

        UsernamePasswordAuthenticationToken auth =
                (UsernamePasswordAuthenticationToken) SecurityContextHolder.getContext()
                        .getAuthentication();
        assertThat(auth).isNotNull();
        assertThat(auth.isAuthenticated()).isTrue();
    }

    @Test
    void inactiveUserReturns401() throws Exception {
        when(request.getHeader("Authorization")).thenReturn("Bearer token.inactive.user");
        when(jwtUtil.extractUsername("token.inactive.user")).thenReturn("inactive@example.com");

        User user = new User();
        user.setId(java.util.UUID.randomUUID());
        user.setEmail("inactive@example.com");
        user.setPasswordHash("hash");
        user.setActive(false);
        user.setRole("USER");

        when(userRepository.findByEmailIgnoreCase("inactive@example.com")).thenReturn(
                java.util.Optional.of(user));

        filter.doFilterInternal(request, response, filterChain);

        verify(response, times(1)).sendError(eq(401), eq("User account is inactive."));
        verify(filterChain, never()).doFilter(request, response);
    }

    @Test
    void nonBearerAuthorizationHeaderPassesThrough() throws Exception {
        when(request.getHeader("Authorization")).thenReturn("Basic somecredentials");

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain, times(1)).doFilter(request, response);
        verify(response, never()).sendError(org.mockito.ArgumentMatchers.anyInt(), anyString());
    }

    @Test
    void expiredTokenReturns401() throws Exception {
        when(request.getHeader("Authorization")).thenReturn("Bearer expired.token");
        when(jwtUtil.extractUsername("expired.token"))
                .thenThrow(new io.jsonwebtoken.ExpiredJwtException(null, null, "expired"));

        filter.doFilterInternal(request, response, filterChain);

        verify(response, times(1)).sendError(eq(401), eq("Invalid or expired token."));
        verify(filterChain, never()).doFilter(request, response);
    }
}
