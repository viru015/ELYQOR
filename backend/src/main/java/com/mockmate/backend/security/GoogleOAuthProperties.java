package com.mockmate.backend.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Arrays;
import java.util.List;

/**
 * Configuration properties for Google OAuth 2.0 / OpenID Connect Sign-In.
 * Client ID and client secret are supplied exclusively via environment variables.
 */
@ConfigurationProperties(prefix = "security.oauth.google")
public class GoogleOAuthProperties {

    private String clientId = "";
    private String clientSecret = "";
    private String redirectUri = "";
    private String allowedRedirectUris =
            "http://localhost:5173/login,http://localhost/login,http://localhost:5173/register,http://localhost/register";
    private String jwksUri = "https://www.googleapis.com/oauth2/v3/certs";
    private String tokenUri = "https://oauth2.googleapis.com/token";
    private String issuers = "https://accounts.google.com,accounts.google.com";
    private long jwksCacheTtlSeconds = 300;

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank();
    }

    public List<String> getAllowedRedirectUriList() {
        if (allowedRedirectUris == null || allowedRedirectUris.isBlank()) {
            return List.of();
        }
        return Arrays.stream(allowedRedirectUris.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    public List<String> getIssuerList() {
        if (issuers == null || issuers.isBlank()) {
            return List.of("https://accounts.google.com", "accounts.google.com");
        }
        return Arrays.stream(issuers.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
    public String getClientSecret() { return clientSecret; }
    public void setClientSecret(String clientSecret) { this.clientSecret = clientSecret; }
    public String getRedirectUri() { return redirectUri; }
    public void setRedirectUri(String redirectUri) { this.redirectUri = redirectUri; }
    public String getAllowedRedirectUris() { return allowedRedirectUris; }
    public void setAllowedRedirectUris(String allowedRedirectUris) { this.allowedRedirectUris = allowedRedirectUris; }
    public String getJwksUri() { return jwksUri; }
    public void setJwksUri(String jwksUri) { this.jwksUri = jwksUri; }
    public String getTokenUri() { return tokenUri; }
    public void setTokenUri(String tokenUri) { this.tokenUri = tokenUri; }
    public String getIssuers() { return issuers; }
    public void setIssuers(String issuers) { this.issuers = issuers; }
    public long getJwksCacheTtlSeconds() { return jwksCacheTtlSeconds; }
    public void setJwksCacheTtlSeconds(long jwksCacheTtlSeconds) { this.jwksCacheTtlSeconds = jwksCacheTtlSeconds; }
}
