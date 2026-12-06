package com.mockmate.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.exception.AiServiceException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.DefaultUriBuilderFactory;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
public class AiClient {

    private static final Logger log = LoggerFactory.getLogger(AiClient.class);

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final int timeoutSeconds;

    public AiClient(RestClient.Builder builder,
                    @Value("${ai.service.url}") String baseUrl,
                    @Value("${ai.service.internal-key}") String internalKey,
                    @Value("${ai.service.timeout-seconds:30}") int timeoutSeconds) {
        this.objectMapper = new ObjectMapper();
        this.timeoutSeconds = timeoutSeconds;
        this.restClient = builder
                .baseUrl(baseUrl)
                .defaultHeaders(h -> h.set("X-Internal-Key", internalKey))
                .uriBuilderFactory(new DefaultUriBuilderFactory(baseUrl))
                .build();
    }

    /**
     * Checks whether the AI service is reachable and responding.
     * Used by the actuator health indicator.
     */
    public boolean isHealthy() {
        try {
            var response = restClient.get()
                    .uri("/health")
                    .retrieve()
                    .toEntity(String.class);
            return response.getStatusCode().isError() == false;
        } catch (Exception e) {
            log.warn("AI service health check failed: {}", e.getMessage());
            return false;
        }
    }

    public Map<String, Object> generateQuestions(String jobRole, String experienceLevel, String difficulty,
                                                 Integer count, java.util.List<String> skills,
                                                 Map<String, Object> context) {
        Map<String, Object> body = Map.of(
                "job_role", jobRole,
                "experience_level", experienceLevel,
                "difficulty", difficulty,
                "count", count,
                "skills", skills != null ? skills : List.of(),
                "context", context != null ? context : Map.of()
        );
        try {
            return restClient.post()
                    .uri("/ai/questions/generate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .onStatus(status -> status.isError(), (req, res) -> {
                        throw new AiServiceException("AI question generation failed: HTTP " + res.getStatusCode());
                    })
                    .body(Map.class);
        } catch (RestClientResponseException e) {
            throw new AiServiceException("AI question generation failed: " + e.getResponseBodyAsString(), e);
        } catch (Exception e) {
            throw new AiServiceException("AI question generation failed: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> evaluateAnswer(String questionText, String answerText,
                                              String expectedFocus, String jobRole, String experienceLevel) {
        Map<String, Object> body = Map.of(
                "question_text", questionText,
                "answer_text", answerText,
                "expected_focus", expectedFocus,
                "job_role", jobRole,
                "experience_level", experienceLevel
        );
        try {
            return restClient.post()
                    .uri("/ai/answers/evaluate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .onStatus(status -> status.isError(), (req, res) -> {
                        throw new AiServiceException("AI answer evaluation failed: HTTP " + res.getStatusCode());
                    })
                    .body(Map.class);
        } catch (RestClientResponseException e) {
            throw new AiServiceException("AI answer evaluation failed: " + e.getResponseBodyAsString(), e);
        } catch (Exception e) {
            throw new AiServiceException("AI answer evaluation failed: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> generateFollowUp(String questionText, String answerText,
                                                String evaluationFeedback, String jobRole,
                                                String experienceLevel) {
        Map<String, Object> body = Map.of(
                "question_text", questionText,
                "answer_text", answerText,
                "evaluation_feedback", evaluationFeedback,
                "job_role", jobRole,
                "experience_level", experienceLevel
        );
        try {
            return restClient.post()
                    .uri("/ai/followup/generate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .onStatus(status -> status.isError(), (req, res) -> {
                        throw new AiServiceException("AI follow-up generation failed: HTTP " + res.getStatusCode());
                    })
                    .body(Map.class);
        } catch (RestClientResponseException e) {
            throw new AiServiceException("AI follow-up generation failed: " + e.getResponseBodyAsString(), e);
        } catch (Exception e) {
            throw new AiServiceException("AI follow-up generation failed: " + e.getMessage(), e);
        }
    }
}
