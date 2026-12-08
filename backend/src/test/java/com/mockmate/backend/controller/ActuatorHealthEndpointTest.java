package com.mockmate.backend.controller;

import com.mockmate.backend.service.AiClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression tests for Actuator health endpoint accessibility.
 * <p>
 * The health endpoint and its sub-paths (/health/readiness, /health/liveness)
 * must be publicly accessible without authentication so that load balancers
 * and monitoring systems can probe the application. All other protected API
 * endpoints must still require authentication.
 */
@SpringBootTest(
    webEnvironment = WebEnvironment.MOCK
)
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:testdb",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.flyway.enabled=false",
    "spring.jpa.hibernate.ddl-auto=create",
    "management.health.defaults.enabled=false"
})
class ActuatorHealthEndpointTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AiClient aiClient;

    @Test
    void healthEndpointIsPubliclyAccessibleWithoutAuthentication() throws Exception {
        when(aiClient.isHealthy()).thenReturn(true);
        mockMvc.perform(MockMvcRequestBuilders.get("/actuator/health"))
                .andExpect(status().isOk());
    }

    @Test
    void healthReadinessEndpointIsPubliclyAccessible() throws Exception {
        when(aiClient.isHealthy()).thenReturn(true);
        mockMvc.perform(MockMvcRequestBuilders.get("/actuator/health/readiness"))
                .andExpect(status().isOk());
    }

    @Test
    void healthLivenessEndpointIsPubliclyAccessible() throws Exception {
        when(aiClient.isHealthy()).thenReturn(true);
        mockMvc.perform(MockMvcRequestBuilders.get("/actuator/health/liveness"))
                .andExpect(status().isOk());
    }

    @Test
    void protectedApiEndpointsRequireAuthentication() throws Exception {
        when(aiClient.isHealthy()).thenReturn(true);
        mockMvc.perform(MockMvcRequestBuilders.get("/api/interviews"))
                .andExpect(status().isUnauthorized());
    }
}
