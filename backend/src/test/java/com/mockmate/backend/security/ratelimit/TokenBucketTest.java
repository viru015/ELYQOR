package com.mockmate.backend.security.ratelimit;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TokenBucketTest {

    @Test
    void shouldConsumeTokensUpToLimit() {
        TokenBucket bucket = new TokenBucket(3, 60);

        assertThat(bucket.tryConsume("key1")).isTrue();
        assertThat(bucket.tryConsume("key1")).isTrue();
        assertThat(bucket.tryConsume("key1")).isTrue();
        assertThat(bucket.tryConsume("key1")).isFalse(); // exhausted
    }

    @Test
    void shouldTrackKeysIndependently() {
        TokenBucket bucket = new TokenBucket(1, 60);

        assertThat(bucket.tryConsume("key1")).isTrue();
        assertThat(bucket.tryConsume("key1")).isFalse(); // key1 exhausted
        assertThat(bucket.tryConsume("key2")).isTrue();  // key2 still has tokens
    }

    @Test
    void shouldReturnZeroRetryAfterWhenTokensAvailable() {
        TokenBucket bucket = new TokenBucket(5, 60);
        bucket.tryConsume("key1");

        assertThat(bucket.retryAfterSeconds("key1")).isZero();
    }

    @Test
    void shouldReturnPositiveRetryAfterWhenExhausted() {
        TokenBucket bucket = new TokenBucket(1, 60);
        bucket.tryConsume("key1");

        assertThat(bucket.retryAfterSeconds("key1")).isGreaterThan(0);
    }

    @Test
    void shouldRefillTokensAfterWindowElapsed() throws InterruptedException {
        TokenBucket bucket = new TokenBucket(1, 1); // 1 token per 1 second window

        assertThat(bucket.tryConsume("key1")).isTrue();
        assertThat(bucket.tryConsume("key1")).isFalse();

        // Window is 1 second, so we need to wait for refill.
        // With such a small window, refill should happen quickly.
        Thread.sleep(1100);
        assertThat(bucket.tryConsume("key1")).isTrue();
    }
}
