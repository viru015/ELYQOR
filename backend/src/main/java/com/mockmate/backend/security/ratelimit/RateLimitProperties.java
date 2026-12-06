package com.mockmate.backend.security.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.ratelimit")
public class RateLimitProperties {

    /**
     * Whether rate limiting is enabled. Default true.
     */
    private boolean enabled = true;

    /**
     * Maximum requests per window for registration endpoint.
     */
    private int registerMaxTokens = 5;

    /**
     * Window size in seconds for registration endpoint.
     */
    private long registerWindowSeconds = 60;

    /**
     * Maximum requests per window for login endpoint.
     */
    private int loginMaxTokens = 10;

    /**
     * Window size in seconds for login endpoint.
     */
    private long loginWindowSeconds = 60;

    /**
     * Maximum requests per window for general authentication endpoints.
     */
    private int authMaxTokens = 20;

    /**
     * Window size in seconds for general authentication endpoints.
     */
    private long authWindowSeconds = 60;

    /**
     * Maximum requests per window for AI endpoints (question generation, evaluation).
     */
    private int aiMaxTokens = 30;

    /**
     * Window size in seconds for AI endpoints.
     */
    private long aiWindowSeconds = 60;

    // Getters and setters

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public int getRegisterMaxTokens() {
        return registerMaxTokens;
    }

    public void setRegisterMaxTokens(int registerMaxTokens) {
        this.registerMaxTokens = registerMaxTokens;
    }

    public long getRegisterWindowSeconds() {
        return registerWindowSeconds;
    }

    public void setRegisterWindowSeconds(long registerWindowSeconds) {
        this.registerWindowSeconds = registerWindowSeconds;
    }

    public void setLoginMaxTokens(int loginMaxTokens) {
        this.loginMaxTokens = loginMaxTokens;
    }

    public int getLoginMaxTokens() {
        return loginMaxTokens;
    }

    public long getLoginWindowSeconds() {
        return loginWindowSeconds;
    }

    public void setAuthMaxTokens(int authMaxTokens) {
        this.authMaxTokens = authMaxTokens;
    }

    public int getAuthMaxTokens() {
        return authMaxTokens;
    }

    public long getAuthWindowSeconds() {
        return authWindowSeconds;
    }

    public void setAuthWindowSeconds(long authWindowSeconds) {
        this.authWindowSeconds = authWindowSeconds;
    }

    public int getAiMaxTokens() {
        return aiMaxTokens;
    }

    public void setAiMaxTokens(int aiMaxTokens) {
        this.aiMaxTokens = aiMaxTokens;
    }

    public long getAiWindowSeconds() {
        return aiWindowSeconds;
    }

    public void setAiWindowSeconds(long aiWindowSeconds) {
        this.aiWindowSeconds = aiWindowSeconds;
    }
}
