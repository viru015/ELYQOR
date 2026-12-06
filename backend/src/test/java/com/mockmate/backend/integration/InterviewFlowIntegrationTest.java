package com.mockmate.backend.integration;

import com.mockmate.backend.dto.AnswerDto;
import com.mockmate.backend.dto.AuthDto;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.dto.ReportDto;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.ClassOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestClassOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

/**
 * End-to-end integration test for the full interview flow.
 *
 * Requires Docker (Testcontainers launches a PostgreSQL 15 container). If Docker is
 * not reachable from this JVM the class is skipped with a reason; the AI service is
 * always replaced with a {@link MockBean}, so no LLM credentials are needed.
 *
 * On Windows Docker Desktop, the daemon is reachable via the named pipe
 * {@code npipe:////./pipe/dockerDesktopLinuxEngine}. The {@link #dockerAvailable()}
 * method tries this endpoint before falling back to the default DockerClientFactory
 * detection.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestClassOrder(ClassOrderer.OrderAnnotation.class)
class InterviewFlowIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine")
            .withDatabaseName("mockmate")
            .withUsername("mockmate")
            .withPassword("mockmate");

    static boolean containerStarted;

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        // When Docker is unavailable, use a dummy datasource that is never connected to;
        // Flyway is disabled and Hibernate schema management is off, so the context loads.
        registry.add("spring.datasource.url", () -> containerStarted ? postgres.getJdbcUrl() : "jdbc:postgresql://localhost:5432/mockmate");
        registry.add("spring.jpa.properties.hibernate.dialect", () -> "org.hibernate.dialect.PostgreSQLDialect");
        registry.add("spring.jpa.properties.hibernate.jdbc.isolation_level", () -> "2");
        registry.add("spring.jpa.properties.hibernate.temp.use_jdbc_metadata_defaults", () -> "false");
        registry.add("spring.datasource.username", () -> containerStarted ? postgres.getUsername() : "sa");
        registry.add("spring.datasource.password", () -> containerStarted ? postgres.getPassword() : "");
        registry.add("spring.datasource.hikari.minimum-idle", () -> "0");
        // Tests never let Hibernate manage the schema; Flyway runs only when Docker is up.
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "none");
        registry.add("spring.flyway.enabled", () -> containerStarted);
    }

    @BeforeAll
    static void startContainer() {
        try {
            postgres.start();
            containerStarted = true;
        } catch (Throwable t) {
            containerStarted = false;
            System.err.println("Testcontainers unavailable, skipping Docker-dependent integration tests: " + t.getMessage());
        }
    }

    @AfterAll
    static void stopContainer() {
        if (containerStarted) {
            try { postgres.stop(); } catch (Throwable ignored) {}
        }
    }

    @BeforeEach
    void requireDocker() {
        Assumptions.assumeTrue(containerStarted, "Docker daemon not reachable — skipping Testcontainers integration test");
    }

    @LocalServerPort int port;
    @Autowired TestRestTemplate rest;
    @MockBean com.mockmate.backend.service.AiClient aiClient;

    static String tokenA;
    static String interviewIdA;
    static String questionIdA;

    static boolean dockerAvailable() {
        // On Windows Docker Desktop, the daemon is reachable via the named pipe
        // npipe:////./pipe/dockerDesktopLinuxEngine. Set DOCKER_HOST before running
        // tests to enable Testcontainers on this host:
        //   export DOCKER_HOST=npipe:////./pipe/dockerDesktopLinuxEngine
        try {
            DockerClientFactory.instance().client().pingCmd().exec();
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    @Test
    @Order(1)
    void registerAndLoginUserA() {
        AuthDto.RegisterRequest reg = new AuthDto.RegisterRequest();
        reg.setEmail("alice@example.com");
        reg.setPassword("password123");
        reg.setFullName("Alice Engineer");

        ResponseEntity<AuthDto.AuthResponse> r = rest.postForEntity("/api/auth/register", reg, AuthDto.AuthResponse.class);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody().getToken()).isNotNull();
        tokenA = r.getBody().getToken();

        AuthDto.LoginRequest login = new AuthDto.LoginRequest();
        login.setEmail("alice@example.com");
        login.setPassword("password123");
        ResponseEntity<AuthDto.AuthResponse> l = rest.postForEntity("/api/auth/login", login, AuthDto.AuthResponse.class);
        assertThat(l.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @Order(2)
    void duplicateRegistrationFails() {
        AuthDto.RegisterRequest reg = new AuthDto.RegisterRequest();
        reg.setEmail("alice@example.com");
        reg.setPassword("password123");
        reg.setFullName("Alice Engineer");
        ResponseEntity<AuthDto.AuthResponse> r = rest.postForEntity("/api/auth/register", reg, AuthDto.AuthResponse.class);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    @Order(3)
    void mockAiConfiguredAndInterviewCreated() {
        when(aiClient.generateQuestions(anyString(), anyString(), anyString(), any(Integer.class),
                any(List.class), any(Map.class)))
                .thenReturn(Map.of("questions", List.of(
                        Map.of("question_text", "Tell me about yourself.", "question_type", "opening",
                                "expected_focus", List.of("communication"), "ai_metadata", Map.of()),
                        Map.of("question_text", "What is Spring Boot?", "question_type", "technical",
                                "expected_focus", List.of("java", "spring"), "ai_metadata", Map.of())
                )));
        when(aiClient.evaluateAnswer(anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenReturn(Map.of(
                        "score", 80.0,
                        "criteria", Map.of("correctness", 4.0, "relevance", 4.0, "completeness", 4.0, "clarity", 4.0, "practical_understanding", 4.0),
                        "strengths", List.of("Clear structure"),
                        "weaknesses", List.of("Needs an example"),
                        "missing_concepts", List.of("STAR"),
                        "suggested_improvements", List.of("Use STAR method"),
                        "better_explanation", "Use STAR: situation, task, action, result.",
                        "follow_up_recommended", false,
                        "follow_up_question", null
                ));

        InterviewDto.InterviewRequest req = new InterviewDto.InterviewRequest();
        req.setJobRole("Software Engineer");
        req.setExperienceLevel("Mid");
        req.setDifficulty("Medium");
        req.setDurationMinutes(30);
        req.setMaxQuestions(8);

        ResponseEntity<InterviewDto.InterviewResponse> create =
                rest.exchange("/api/interviews", HttpMethod.POST, authReq(req), InterviewDto.InterviewResponse.class);
        assertThat(create.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(create.getBody().getStatus()).isEqualTo("CREATED");
        interviewIdA = create.getBody().getId();

        ResponseEntity<InterviewDto.InterviewStartResult> start =
                rest.exchange("/api/interviews/" + interviewIdA + "/start", HttpMethod.POST, authReq(null),
                        InterviewDto.InterviewStartResult.class);
        assertThat(start.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(start.getBody().getFirstQuestion().getQuestionText()).isEqualTo("Tell me about yourself.");
        questionIdA = start.getBody().getFirstQuestion().getId();
    }

    @Test
    @Order(4)
    void submitAnswerCompletesInterview() {
        AnswerDto.AnswerSubmitRequest ans = new AnswerDto.AnswerSubmitRequest();
        ans.setAnswerText("I am a software engineer with 3 years of Java and Spring Boot experience.");

        ResponseEntity<InterviewDto.AnswerSubmissionResult> r = rest.exchange(
                "/api/interviews/" + interviewIdA + "/questions/" + questionIdA + "/answers",
                HttpMethod.POST, authReq(ans), InterviewDto.AnswerSubmissionResult.class);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody().getAnswer().getAiScore()).isEqualByComparingTo(BigDecimal.valueOf(80));
        assertThat(r.getBody().getAnswer().getEvaluationStatus()).isEqualTo("COMPLETED");
        assertThat(r.getBody().isInterviewCompleted()).isTrue();
        assertThat(r.getBody().getNextQuestion()).isNull();
    }

    @Test
    @Order(5)
    void reportAndDashboardUsePersistedData() {
        ResponseEntity<ReportDto.InterviewReport> report =
                rest.exchange("/api/reports/" + interviewIdA, HttpMethod.GET, authReq(null),
                        new ParameterizedTypeReference<>() {});
        assertThat(report.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(report.getBody().getOverallScore()).isEqualByComparingTo(BigDecimal.valueOf(80));
        assertThat(report.getBody().getQuestions()).hasSize(1);
        assertThat(report.getBody().getQuestions().get(0).getScore()).isEqualByComparingTo(BigDecimal.valueOf(80));

        ResponseEntity<List> history = rest.exchange("/api/interviews", HttpMethod.GET, authReq(null), List.class);
        assertThat(history.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(history.getBody()).hasSize(1);

        ResponseEntity<Map> dashboard = rest.exchange("/api/dashboard", HttpMethod.GET, authReq(null), Map.class);
        assertThat(dashboard.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(dashboard.getBody().get("totalInterviews")).isEqualTo(1);
    }

    @Test
    @Order(6)
    void crossUserAccessIsDenied() {
        AuthDto.RegisterRequest reg = new AuthDto.RegisterRequest();
        reg.setEmail("bob@example.com");
        reg.setPassword("password123");
        reg.setFullName("Bob");
        rest.postForEntity("/api/auth/register", reg, AuthDto.AuthResponse.class);

        AuthDto.LoginRequest login = new AuthDto.LoginRequest();
        login.setEmail("bob@example.com");
        login.setPassword("password123");
        ResponseEntity<AuthDto.AuthResponse> l = rest.postForEntity("/api/auth/login", login, AuthDto.AuthResponse.class);
        String tokenB = l.getBody().getToken();

        ResponseEntity<Void> forbidden = rest.exchange("/api/interviews/" + interviewIdA, HttpMethod.GET,
                authReq(tokenB, null), Void.class);
        assertThat(forbidden.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<Void> forbiddenReport = rest.exchange("/api/reports/" + interviewIdA, HttpMethod.GET,
                authReq(tokenB, null), Void.class);
        assertThat(forbiddenReport.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    private HttpEntity<Object> authReq(Object body) {
        return authReq(tokenA, body);
    }

    private HttpEntity<Object> authReq(String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return new HttpEntity<>(body, headers);
    }
}
