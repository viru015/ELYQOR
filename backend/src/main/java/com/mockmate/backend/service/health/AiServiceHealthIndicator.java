package com.mockmate.backend.service.health;

import com.mockmate.backend.service.AiClient;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

@Component
public class AiServiceHealthIndicator implements HealthIndicator {

    private final AiClient aiClient;

    public AiServiceHealthIndicator(AiClient aiClient) {
        this.aiClient = aiClient;
    }

    @Override
    public Health health() {
        if (aiClient.isHealthy()) {
            return Health.up()
                    .withDetail("ai-service", "reachable")
                    .build();
        }
        return Health.down()
                .withDetail("ai-service", "unreachable")
                .build();
    }
}
