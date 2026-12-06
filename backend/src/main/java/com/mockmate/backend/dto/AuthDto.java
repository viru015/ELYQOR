package com.mockmate.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDto {

    public static class RegisterRequest {
        @NotBlank
        @Size(max = 255)
        @Email
        private String email;

        @NotBlank
        @Size(min = 8, max = 255)
        private String password;

        @NotBlank
        @Size(max = 255)
        private String fullName;

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
    }

    public static class LoginRequest {
        @NotBlank
        @Email
        private String email;

        @NotBlank
        private String password;

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    public static class AuthResponse {
        private String id;
        private String token;
        private String type = "Bearer";
        private String email;
        private String fullName;
        private boolean newUser;

        public AuthResponse(String id, String token, String email, String fullName) {
            this.id = id;
            this.token = token;
            this.email = email;
            this.fullName = fullName;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public String getType() { return type; }
        public void setType(String type) { this.type = type; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        public boolean isNewUser() { return newUser; }
        public void setNewUser(boolean newUser) { this.newUser = newUser; }
    }

    public static class GoogleAuthRequest {
        private String idToken;
        private String code;
        private String codeVerifier;
        private String redirectUri;

        public String getIdToken() { return idToken; }
        public void setIdToken(String idToken) { this.idToken = idToken; }
        public String getCode() { return code; }
        public void setCode(String code) { this.code = code; }
        public String getCodeVerifier() { return codeVerifier; }
        public void setCodeVerifier(String codeVerifier) { this.codeVerifier = codeVerifier; }
        public String getRedirectUri() { return redirectUri; }
        public void setRedirectUri(String redirectUri) { this.redirectUri = redirectUri; }
    }

    public record GoogleOAuthProviderConfig(
            boolean enabled,
            boolean configured,
            String clientId,
            String message
    ) {}

    public record OAuthConfigResponse(
            GoogleOAuthProviderConfig google
    ) {}
}
