package com.mockmate.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.dto.ReportDto;
import com.mockmate.backend.dto.VoiceDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.service.UserService;
import com.mockmate.backend.service.VoiceInterviewService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class VoiceInterviewControllerTest {

    @Mock VoiceInterviewService voiceInterviewService;
    @Mock UserService userService;
    @Mock UserDetails userDetails;

    private MockMvc mockMvc;
    private UUID userId;
    private UUID interviewId;
    private UUID sessionId;

    @RestControllerAdvice
    static class TestAdvice {
        @ExceptionHandler(HttpMessageNotReadableException.class)
        org.springframework.http.ResponseEntity<String> handleUnreadable(HttpMessageNotReadableException ex) {
            return org.springframework.http.ResponseEntity.badRequest().body(ex.getMessage());
        }
    }

    @BeforeEach
    void setUp() {
        // Use strict default Jackson ObjectMapper (FAIL_ON_UNKNOWN_PROPERTIES remains enabled)
        ObjectMapper strictMapper = new ObjectMapper();
        VoiceInterviewController controller = new VoiceInterviewController(voiceInterviewService, userService);
        HandlerMethodArgumentResolver authPrincipalResolver = new HandlerMethodArgumentResolver() {
            @Override
            public boolean supportsParameter(MethodParameter parameter) {
                return UserDetails.class.isAssignableFrom(parameter.getParameterType());
            }

            @Override
            public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
                                          NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
                return userDetails;
            }
        };
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setCustomArgumentResolvers(authPrincipalResolver)
                .setControllerAdvice(new TestAdvice())
                .setMessageConverters(new MappingJackson2HttpMessageConverter(strictMapper))
                .build();

        userId = UUID.fromString("11111111-1111-1111-1111-111111111111");
        interviewId = UUID.fromString("22222222-2222-2222-2222-222222222222");
        sessionId = UUID.fromString("33333333-3333-3333-3333-333333333333");

        User user = new User("voice@example.com", "hash", "Voice Candidate");
        user.setId(userId);
        lenient().when(userDetails.getUsername()).thenReturn("voice@example.com");
        lenient().when(userService.getUserByEmail("voice@example.com")).thenReturn(user);
    }

    @Test
    void saveTranscriptsAcceptsBothFinalAndLegacyIsFinalWithoutDisablingUnknownFieldCheck() throws Exception {
        when(voiceInterviewService.saveTranscriptEntries(eq(interviewId), eq(sessionId), eq(userId), any()))
                .thenReturn(List.of(new VoiceDto.VoiceTranscriptEntryDto(
                        "e-1", "AI", "Hello", null, 0, true, "2026-12-06T08:00:00Z", null)));

        String canonicalPayload = """
                {
                  "entries": [
                    {
                      "speaker": "AI",
                      "transcriptText": "Describe your backend architecture.",
                      "sequenceIndex": 0,
                      "final": true,
                      "spokenAt": "2026-12-06T08:00:00Z"
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/voice/interviews/" + interviewId + "/sessions/" + sessionId + "/transcripts")
                        .principal(() -> "voice@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(canonicalPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].speaker").value("AI"))
                .andExpect(jsonPath("$[0].final").value(true));

        String legacyAliasPayload = """
                {
                  "entries": [
                    {
                      "speaker": "CANDIDATE",
                      "transcriptText": "We use PostgreSQL with read replicas.",
                      "sequenceIndex": 1,
                      "isFinal": false,
                      "spokenAt": "2026-12-06T08:01:00Z"
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/voice/interviews/" + interviewId + "/sessions/" + sessionId + "/transcripts")
                        .principal(() -> "voice@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(legacyAliasPayload))
                .andExpect(status().isOk());

        ArgumentCaptor<VoiceDto.TranscriptBatchRequest> captor =
                ArgumentCaptor.forClass(VoiceDto.TranscriptBatchRequest.class);
        verify(voiceInterviewService, times(2))
                .saveTranscriptEntries(eq(interviewId), eq(sessionId), eq(userId), captor.capture());

        assertThat(captor.getAllValues().get(0).getEntries().get(0).isFinal()).isTrue();
        assertThat(captor.getAllValues().get(1).getEntries().get(0).isFinal()).isFalse();

        // Unknown fields must STILL be rejected by strict Jackson validation
        String unknownFieldPayload = """
                {
                  "entries": [
                    {
                      "speaker": "AI",
                      "transcriptText": "Hello",
                      "sequenceIndex": 0,
                      "final": true,
                      "unexpectedProperty": "boom"
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/voice/interviews/" + interviewId + "/sessions/" + sessionId + "/transcripts")
                        .principal(() -> "voice@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unknownFieldPayload))
                .andExpect(status().isBadRequest())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("unexpectedProperty")));
    }

    @Test
    void completeEndpointSucceedsWithFinalAndLegacyIsFinalEntries() throws Exception {
        InterviewDto.InterviewResponse iv = new InterviewDto.InterviewResponse(
                interviewId.toString(), "Backend Engineer", "Senior", "Medium",
                30, 5, "COMPLETED", "VOICE", BigDecimal.valueOf(88), null, null, null);
        ReportDto.InterviewReport report = new ReportDto.InterviewReport(
                interviewId.toString(), "Backend Engineer", "Senior", "Medium", "VOICE",
                BigDecimal.valueOf(88), 1, 1, null, null, null, List.of(), List.of(), List.of());

        when(voiceInterviewService.completeVoiceSession(eq(interviewId), eq(sessionId), eq(userId), any()))
                .thenReturn(new VoiceDto.VoiceCompleteResponse(iv, report));

        String completePayload = """
                {
                  "endReason": "user_ended",
                  "entries": [
                    {
                      "speaker": "AI",
                      "transcriptText": "Tell me about caching.",
                      "sequenceIndex": 0,
                      "final": true,
                      "spokenAt": "2026-12-06T08:00:00Z"
                    },
                    {
                      "speaker": "CANDIDATE",
                      "transcriptText": "We use cache-aside with Redis TTLs.",
                      "sequenceIndex": 1,
                      "isFinal": true,
                      "spokenAt": "2026-12-06T08:00:20Z"
                    }
                  ]
                }
                """;

        mockMvc.perform(post("/api/voice/interviews/" + interviewId + "/sessions/" + sessionId + "/complete")
                        .principal(() -> "voice@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(completePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.interview.status").value("COMPLETED"))
                .andExpect(jsonPath("$.report.overallScore").value(88));
    }
}
