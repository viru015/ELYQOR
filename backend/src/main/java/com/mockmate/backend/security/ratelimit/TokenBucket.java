package com.mockmate.backend.security.ratelimit;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * A simple in-memory token bucket rate limiter.
 *
 * <p>Each bucket is keyed by a unique client+endpoint combination. Tokens are
 * replenished at a fixed rate per window. When a bucket is empty, requests are
 * rejected until the next refill.
 *
 * <p>This implementation is thread-safe and suitable for a single JVM
 * deployment. It does not require external infrastructure. For multi-instance
 * deployments, a distributed store (e.g. Redis) would be needed.
 */
public class TokenBucket {

    private final int maxTokens;
    private final long windowSeconds;
    private final ConcurrentMap<String, BucketState> buckets = new ConcurrentHashMap<>();

    public TokenBucket(int maxTokens, long windowSeconds) {
        this.maxTokens = maxTokens;
        this.windowSeconds = windowSeconds * 1000L; // convert to millis
    }

    /**
     * Attempts to consume one token for the given key.
     *
     * @param key the rate-limit key (typically client IP + endpoint)
     * @return true if a token was consumed (request allowed), false if rate limited
     */
    public boolean tryConsume(String key) {
        long now = Instant.now().toEpochMilli();
        BucketState state = buckets.computeIfAbsent(key, k -> new BucketState(now, maxTokens));

        synchronized (state) {
            // Refill tokens based on elapsed time
            long elapsed = now - state.lastRefill;
            if (elapsed > 0) {
                long refillTokens = elapsed * maxTokens / windowSeconds;
                if (refillTokens > 0) {
                    state.tokens = (int) Math.min(maxTokens, state.tokens + refillTokens);
                    state.lastRefill = now;
                }
            }

            if (state.tokens >= 1) {
                state.tokens--;
                return true;
            }
            return false;
        }
    }

    /**
     * Returns the approximate seconds until the next token will be available.
     */
    public long retryAfterSeconds(String key) {
        BucketState state = buckets.get(key);
        if (state == null || state.tokens >= 1) {
            return 0;
        }
        synchronized (state) {
            long now = Instant.now().toEpochMilli();
            long elapsed = now - state.lastRefill;
            long refillTokens = elapsed * maxTokens / windowSeconds;
            long tokensAfterRefill = Math.min(maxTokens, state.tokens + refillTokens);
            if (tokensAfterRefill >= 1) {
                return 0;
            }
            long tokensNeeded = 1 - tokensAfterRefill;
            long millisPerToken = windowSeconds / maxTokens;
            return Math.max(1, (tokensNeeded * millisPerToken + 999) / 1000);
        }
    }

    private static class BucketState {
        long lastRefill;
        int tokens;

        BucketState(long lastRefill, int tokens) {
            this.lastRefill = lastRefill;
            this.tokens = tokens;
        }
    }
}
