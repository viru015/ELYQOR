package com.mockmate.backend.security.ratelimit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Servlet filter that enforces per-endpoint rate limits using an in-memory token bucket.
 *
 * <p>Rate limits are applied based on the request path and client IP address.
 * When a limit is exceeded, the filter returns HTTP 429 with a
 * {@code Retry-After} header indicating how many seconds to wait before retrying.
 *
 * <p>This is a single-JVM, in-memory implementation. It does not require
 * external infrastructure such as Redis. For horizontal scaling across multiple
 * backend instances, a distributed rate-limit store would be required.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitProperties properties;
    private final TokenBucket registerBucket;
    private final TokenBucket loginBucket;
    private final TokenBucket authBucket;
    private final TokenBucket aiBucket;

    public RateLimitFilter(RateLimitProperties properties) {
        this.properties = properties;
        this.registerBucket = new TokenBucket(properties.getRegisterMaxTokens(), properties.getRegisterWindowSeconds());
        this.loginBucket = new TokenBucket(properties.getLoginMaxTokens(), properties.getLoginWindowSeconds());
        this.authBucket = new TokenBucket(properties.getAuthMaxTokens(), properties.getAuthWindowSeconds());
        this.aiBucket = new TokenBucket(properties.getAiMaxTokens(), properties.getAiWindowSeconds());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        if (!properties.isEnabled()) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        String clientIp = getClientIp(request);

        TokenBucket bucket = selectBucket(path);
        String key = clientIp + ":" + path;

        if (bucket != null && !bucket.tryConsume(key)) {
            long retryAfter = bucket.retryAfterSeconds(key);
            response.setStatus(429);
            response.setHeader("Content-Type", "application/json");
            response.setHeader("Retry-After", String.valueOf(retryAfter));
            response.setHeader("X-RateLimit-Limit", String.valueOf(bucketLimit(bucket)));
            response.setHeader("X-RateLimit-Remaining", "0");
            response.getWriter().write(
                    "{\"error\":\"RATE_LIMIT_EXCEEDED\",\"message\":\"Rate limit exceeded. Try again later.\"}");
            response.getWriter().flush();
            return;
        }

        filterChain.doFilter(request, response);
    }

    private TokenBucket selectBucket(String path) {
        if (path.contains("/api/auth/register")) {
            return registerBucket;
        }
        if (path.contains("/api/auth/login")) {
            return loginBucket;
        }
        if (path.contains("/api/auth")) {
            return authBucket;
        }
        if (path.contains("/api/interviews/") && path.contains("/answers")
                || path.contains("/api/interviews/") && path.contains("/start")) {
            return aiBucket;
        }
        return null;
    }

    private int bucketLimit(TokenBucket bucket) {
        if (bucket == registerBucket) return properties.getRegisterMaxTokens();
        if (bucket == loginBucket) return properties.getLoginMaxTokens();
        if (bucket == authBucket) return properties.getAuthMaxTokens();
        if (bucket == aiBucket) return properties.getAiMaxTokens();
        return 0;
    }

    private String getClientIp(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isEmpty()) {
            // Take the first (client) IP in the chain
            return xForwardedFor.split(",")[0].trim();
        }
        String xRealIp = request.getHeader("X-Real-IP");
        if (xRealIp != null && !xRealIp.isEmpty()) {
            return xRealIp;
        }
        return request.getRemoteAddr();
    }
}
