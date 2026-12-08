package com.mockmate.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.AuthDto;
import com.mockmate.backend.exception.BusinessException;
import com.mockmate.backend.exception.GlobalExceptionHandler;
import com.mockmate.backend.service.GoogleAuthService;
import com.mockmate.backend.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock UserService userService;
    @Mock GoogleAuthService googleAuthService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        AuthController controller = new AuthController(userService, googleAuthService);
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setMessageConverters(new MappingJackson2HttpMessageConverter(new ObjectMapper()))
                .build();
    }

    @Test
    void oauthConfigExposesOnlyPublicClientIdMetadata() throws Exception {
        when(googleAuthService.getPublicConfig()).thenReturn(
                new AuthDto.OAuthConfigResponse(
                        new AuthDto.GoogleOAuthProviderConfig(true, true, "public-client-id", "Google Sign-In ready")
                )
        );

        mockMvc.perform(get("/api/auth/oauth/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.enabled").value(true))
                .andExpect(jsonPath("$.google.clientId").value("public-client-id"))
                .andExpect(jsonPath("$.google.clientSecret").doesNotExist());
    }

    @Test
    void googleAuthEndpointReturnsJwtOnSuccessAnd401OnInvalidToken() throws Exception {
        AuthDto.AuthResponse ok = new AuthDto.AuthResponse("u-1", "jwt-token-xyz", "user@gmail.com", "User Name");
        ok.setNewUser(true);
        when(googleAuthService.authenticateWithGoogle(any())).thenReturn(ok);

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"valid-google-jwt\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("jwt-token-xyz"))
                .andExpect(jsonPath("$.email").value("user@gmail.com"))
                .andExpect(jsonPath("$.newUser").value(true));

        when(googleAuthService.authenticateWithGoogle(any())).thenThrow(
                new BusinessException(HttpStatus.UNAUTHORIZED, "Invalid Google token signature", "INVALID_GOOGLE_TOKEN")
        );

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"bad-jwt\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("INVALID_GOOGLE_TOKEN"));
    }

    @Test
    void emailPasswordLoginWorksWhileRegisterReturnsDisabledError() throws Exception {
        when(userService.login(any())).thenReturn(
                new AuthDto.AuthResponse("u-2", "jwt-local", "local@example.com", "Local User")
        );
        when(userService.register(any())).thenThrow(
                new BusinessException(
                        HttpStatus.FORBIDDEN,
                        "Email and password registration is temporarily unavailable. Please sign in with Google to create an account.",
                        "REGISTRATION_DISABLED"
                )
        );

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"local@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("jwt-local"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"reg@example.com\",\"password\":\"password123\",\"fullName\":\"Reg User\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("REGISTRATION_DISABLED"))
                .andExpect(jsonPath("$.message").value("Email and password registration is temporarily unavailable. Please sign in with Google to create an account."));

        // Empty body is also rejected cleanly without creating a user
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("REGISTRATION_DISABLED"));
    }
}
