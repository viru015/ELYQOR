package com.mockmate.backend.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.controller.DashboardController;
import com.mockmate.backend.controller.InterviewController;
import com.mockmate.backend.controller.ProfileController;
import com.mockmate.backend.dto.DashboardDto;
import com.mockmate.backend.dto.ProfileDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.exception.GlobalExceptionHandler;
import com.mockmate.backend.repository.UserRepository;
import com.mockmate.backend.security.ratelimit.RateLimitProperties;
import com.mockmate.backend.service.DashboardService;
import com.mockmate.backend.service.InterviewService;
import com.mockmate.backend.service.ProfileService;
import com.mockmate.backend.service.UserService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import javax.crypto.SecretKey;
import java.math.BigDecimal;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class JwtAndSecurityFlowTest {

    private static final String TEST_SECRET = "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=";
    private static final String OTHER_SECRET = "QkJCQkIgQkJCQkIgQkJCQkIgQkJCQkIgQkJCQkIgQkJCQkI=";

    @Mock UserRepository userRepository;
    @Mock DashboardService dashboardService;
    @Mock InterviewService interviewService;
    @Mock ProfileService profileService;
    @Mock UserService userService;

    private JwtUtil jwtUtil;
    private JwtFilter jwtFilter;
    private User activeUser;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        jwtUtil = new JwtUtil(TEST_SECRET, 3600);
        jwtFilter = new JwtFilter(jwtUtil, userRepository);

        activeUser = new User("User@Example.com", "hashed", "Ashirvad Singh");
        activeUser.setId(UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"));
        activeUser.setActive(true);

        mockMvc = MockMvcBuilders.standaloneSetup(
                        new DashboardController(dashboardService, userService),
                        new InterviewController(interviewService, userService),
                        new ProfileController(profileService, userService)
                )
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setMessageConverters(new MappingJackson2HttpMessageConverter(new ObjectMapper()))
                .addFilters(jwtFilter)
                .build();
    }

    @Test
    void validJwtAuthorizesDashboardInterviewsAndProfile() throws Exception {
        String token = jwtUtil.generateToken(org.springframework.security.core.userdetails.User
                .withUsername(activeUser.getEmail())
                .password("")
                .authorities(activeUser.getAuthorities())
                .build());

        when(userRepository.findByEmailIgnoreCase("User@Example.com")).thenReturn(Optional.of(activeUser));
        when(userService.getUserByEmail("User@Example.com")).thenReturn(activeUser);
        when(dashboardService.getDashboard(activeUser.getId())).thenReturn(
                new DashboardDto.DashboardResponse(
                        1,
                        BigDecimal.valueOf(85),
                        List.of(),
                        new DashboardDto.DashboardResponse.ProgressPoint[0],
                        List.of(),
                        List.of(),
                        List.of("Backend")
                )
        );
        when(interviewService.listInterviews(activeUser.getId())).thenReturn(List.of());
        when(profileService.getProfile(activeUser)).thenReturn(
                new ProfileDto.ProfileResponse(
                        "p1",
                        activeUser.getId().toString(),
                        activeUser.getEmail(),
                        activeUser.getFullName(),
                        "Backend Engineer",
                        "Mid",
                        "Medium",
                        List.of("Java"),
                        Map.of()
                )
        );

        mockMvc.perform(get("/api/dashboard").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalInterviews").value(1));

        mockMvc.perform(get("/api/interviews").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/profile").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("User@Example.com"));
    }

    @Test
    void expiredOrMismatchedJwtReturns401InsteadOf403() throws Exception {
        SecretKey key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(TEST_SECRET));
        String expired = Jwts.builder()
                .subject("user@example.com")
                .issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(key)
                .compact();

        SecretKey wrongKey = Keys.hmacShaKeyFor(Decoders.BASE64.decode(OTHER_SECRET));
        String wrongSig = Jwts.builder()
                .subject("user@example.com")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(wrongKey)
                .compact();

        for (String badToken : List.of(expired, wrongSig, "not.a.jwt")) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/dashboard");
            req.addHeader("Authorization", "Bearer " + badToken);
            MockHttpServletResponse res = new MockHttpServletResponse();
            jwtFilter.doFilter(req, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(401);
        }
    }

    @Test
    void inactiveUserTokenReturns401() throws Exception {
        activeUser.setActive(false);
        String token = jwtUtil.generateToken(org.springframework.security.core.userdetails.User
                .withUsername(activeUser.getEmail())
                .password("")
                .authorities(activeUser.getAuthorities())
                .build());
        when(userRepository.findByEmailIgnoreCase("User@Example.com")).thenReturn(Optional.of(activeUser));

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/dashboard");
        req.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse res = new MockHttpServletResponse();
        jwtFilter.doFilter(req, res, new MockFilterChain());

        assertThat(res.getStatus()).isEqualTo(401);
    }

    @Test
    void parseAllowedOriginsIncludesConfiguredAndLocalhostDefaults() {
        List<String> origins = SecurityConfig.parseAllowedOrigins("https://elyqor-frontend.onrender.com");
        assertThat(origins).contains("http://localhost:5173", "http://localhost", "https://elyqor-frontend.onrender.com");
        assertThat(origins).doesNotContain("*");
    }
}
