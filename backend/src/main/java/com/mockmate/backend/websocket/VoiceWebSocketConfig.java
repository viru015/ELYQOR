package com.mockmate.backend.websocket;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableWebSocket
public class VoiceWebSocketConfig implements WebSocketConfigurer {

    private final VoiceWebSocketHandler voiceWebSocketHandler;

    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private String corsAllowedOrigins;

    public VoiceWebSocketConfig(VoiceWebSocketHandler voiceWebSocketHandler) {
        this.voiceWebSocketHandler = voiceWebSocketHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(voiceWebSocketHandler, "/ws/voice/**")
                .setAllowedOriginPatterns(parseAllowedOriginPatterns(corsAllowedOrigins).toArray(new String[0]));
    }

    /**
     * Parses comma-separated origins into WebSocket origin patterns.
     * Localhost origins are converted to wildcard port patterns (http://localhost*).
     * Production origins are used as exact matches.
     * Always includes localhost development patterns.
     * Never returns wildcard origins (*).
     */
    static List<String> parseAllowedOriginPatterns(String origins) {
        List<String> patterns = new ArrayList<>();
        if (origins != null && !origins.isBlank()) {
            for (String origin : origins.split(",")) {
                origin = origin.trim();
                if (origin.isEmpty()) continue;
                if (isLocalhostOrigin(origin)) {
                    String base = origin.replaceFirst(":\\d+$", "");
                    patterns.add(base + "*");
                } else {
                    patterns.add(origin);
                }
            }
        }
        // Preserve localhost development defaults
        if (!patterns.contains("http://localhost*")) {
            patterns.add(0, "http://localhost*");
        }
        if (!patterns.contains("http://127.0.0.1*")) {
            patterns.add("http://127.0.0.1*");
        }
        return patterns;
    }

    private static boolean isLocalhostOrigin(String origin) {
        return origin.contains("localhost") || origin.contains("127.0.0.1");
    }
}
