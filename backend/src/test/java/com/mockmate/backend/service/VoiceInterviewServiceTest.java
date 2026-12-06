package com.mockmate.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.ReportDto;
import com.mockmate.backend.dto.VoiceDto;
import com.mockmate.backend.entity.*;
import com.mockmate.backend.exception.AccessDeniedBusinessException;
import com.mockmate.backend.exception.BusinessException;
import com.mockmate.backend.repository.*;
import com.mockmate.backend.service.voice.VoiceProvider;
import com.mockmate.backend.service.voice.VoiceProviderRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VoiceInterviewServiceTest {

    @Mock InterviewRepository interviewRepository;
    @Mock VoiceSessionRepository voiceSessionRepository;
    @Mock VoiceTranscriptEntryRepository transcriptRepository;
    @Mock QuestionRepository questionRepository;
    @Mock AnswerRepository answerRepository;
    @Mock UserRepository userRepository;
    @Mock VoiceProviderRegistry providerRegistry;
    @Mock VoiceProvider mockProvider;
    @Mock AiClient aiClient;
    @Mock ReportService reportService;

    private VoiceInterviewService service;
    private UUID userId;
    private UUID interviewId;
    private User user;
    private Interview voiceInterview;

    @BeforeEach
    void setUp() {
        service = new VoiceInterviewService(
                interviewRepository,
                voiceSessionRepository,
                transcriptRepository,
                questionRepository,
                answerRepository,
                userRepository,
                providerRegistry,
                new VoiceInstructionBuilder(),
                aiClient,
                new ScoringService(),
                reportService,
                new ObjectMapper()
        );

        userId = UUID.fromString("11111111-1111-1111-1111-111111111111");
        interviewId = UUID.fromString("22222222-2222-2222-2222-222222222222");

        user = new User("alex@example.com", "hash", "Alex Morgan");
        user.setId(userId);

        voiceInterview = new Interview();
        voiceInterview.setId(interviewId);
        voiceInterview.setUser(user);
        voiceInterview.setJobRole("Backend Engineer");
        voiceInterview.setExperienceLevel("Senior");
        voiceInterview.setDifficulty("Medium");
        voiceInterview.setDurationMinutes(30);
        voiceInterview.setMaxQuestions(5);
        voiceInterview.setStatus(Interview.Status.CREATED);
        voiceInterview.setInterviewMode(Interview.Mode.VOICE);
    }

    @Test
    void getConfigReportsProviderStatusesWithoutExposingSecrets() {
        VoiceProvider.ProviderAvailability geminiAv = new VoiceProvider.ProviderAvailability(
                "gemini-live", "Gemini Live API (Free Tier)", true, false, false,
                "gemini-2.5-flash-native-audio-preview-12-2025", "Aoede", List.of("Aoede", "Puck"),
                "GEMINI_API_KEY is not configured on the server.", false);
        VoiceProvider.ProviderAvailability localAv = new VoiceProvider.ProviderAvailability(
                "self-hosted", "Self-Hosted Local Voice Stack (STT + LLM + TTS)", true, false, false,
                "local-unconfigured", "en_US-lessac-medium", List.of("en_US-lessac-medium"),
                "Self-hosted voice provider is disabled.", false);

        when(providerRegistry.inspectAllProviders()).thenReturn(Map.of(
                "gemini-live", geminiAv,
                "self-hosted", localAv));
        when(providerRegistry.getConfiguredProviderId()).thenReturn("gemini-live");
        when(providerRegistry.resolveProvider(null)).thenThrow(new com.mockmate.backend.exception.AiServiceException("GEMINI_API_KEY missing"));

        VoiceDto.VoiceConfigResponse cfg = service.getConfig();
        assertThat(cfg.isAvailable()).isFalse();
        assertThat(cfg.isTextModeAvailable()).isTrue();
        assertThat(cfg.getProviders()).containsKeys("gemini-live", "self-hosted");
    }

    @Test
    void createSessionRejectsCrossUserAccessAndTextInterviews() {
        UUID otherUser = UUID.fromString("99999999-9999-9999-9999-999999999999");
        when(interviewRepository.findById(interviewId)).thenReturn(Optional.of(voiceInterview));

        assertThatThrownBy(() -> service.createOrResumeSession(interviewId, otherUser, null, null))
                .isInstanceOf(AccessDeniedBusinessException.class);

        voiceInterview.setInterviewMode(Interview.Mode.TEXT);
        assertThatThrownBy(() -> service.createOrResumeSession(interviewId, userId, null, null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("text mode");
    }

    @Test
    void createOrResumeSessionReusesExistingActiveSessionAndUsesResolvedFreeTierProvider() {
        UUID existingSessionId = UUID.fromString("33333333-3333-3333-3333-333333333333");
        VoiceSession existing = new VoiceSession();
        existing.setId(existingSessionId);
        existing.setInterview(voiceInterview);
        existing.setUser(user);
        existing.setVoice("Aoede");
        existing.setStatus(VoiceSession.Status.ACTIVE);
        existing.setDurationLimitSeconds(1800);
        existing.setStartedAt(Instant.now().minusSeconds(30));

        VoiceProvider.ProviderAvailability av = new VoiceProvider.ProviderAvailability(
                "gemini-live", "Gemini Live API (Free Tier)", true, true, true,
                "gemini-2.5-flash-native-audio-preview-12-2025", "Aoede", List.of("Aoede", "Puck"),
                "Gemini Live API ready.", false);

        when(interviewRepository.findById(interviewId)).thenReturn(Optional.of(voiceInterview));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(providerRegistry.resolveProvider(null))
                .thenReturn(new VoiceProviderRegistry.ResolvedVoiceProvider(mockProvider, av, false));
        when(voiceSessionRepository.findFirstByInterviewIdAndStatusInOrderByCreatedAtDesc(eq(interviewId), anyList()))
                .thenReturn(Optional.of(existing));
        when(voiceSessionRepository.save(any(VoiceSession.class))).thenAnswer(inv -> inv.getArgument(0));
        when(interviewRepository.save(any(Interview.class))).thenAnswer(inv -> inv.getArgument(0));

        VoiceDto.VoiceSessionResponse res = service.createOrResumeSession(interviewId, userId, null, null);

        assertThat(res.getSessionId()).isEqualTo(existingSessionId.toString());
        assertThat(res.getProvider()).isEqualTo("gemini-live");
        assertThat(res.isFreeTier()).isTrue();
        assertThat(res.getWsPath()).isEqualTo("/ws/voice/" + interviewId + "/" + existingSessionId);
        verify(voiceSessionRepository).save(existing);
    }

    @Test
    void completeVoiceSessionPersistsTranscriptMaterializesQuestionsAndEvaluates() {
        UUID sessionId = UUID.fromString("33333333-3333-3333-3333-333333333333");
        VoiceSession session = new VoiceSession();
        session.setId(sessionId);
        session.setInterview(voiceInterview);
        session.setUser(user);
        session.setProvider("gemini-live");
        session.setModel("gemini-2.5-flash-native-audio-preview-12-2025");
        session.setVoice("Aoede");
        session.setStatus(VoiceSession.Status.ACTIVE);
        session.setDurationLimitSeconds(1800);

        VoiceTranscriptEntry e1 = new VoiceTranscriptEntry();
        e1.setId(UUID.randomUUID());
        e1.setInterview(voiceInterview);
        e1.setVoiceSession(session);
        e1.setSpeaker("AI");
        e1.setTranscriptText("Tell me about a distributed system you designed.");
        e1.setSequenceIndex(0);

        VoiceTranscriptEntry e2 = new VoiceTranscriptEntry();
        e2.setId(UUID.randomUUID());
        e2.setInterview(voiceInterview);
        e2.setVoiceSession(session);
        e2.setSpeaker("CANDIDATE");
        e2.setTranscriptText("I designed an event-driven billing service with PostgreSQL outbox.");
        e2.setSequenceIndex(1);

        when(interviewRepository.findById(interviewId)).thenReturn(Optional.of(voiceInterview));
        when(voiceSessionRepository.findByIdAndInterviewId(sessionId, interviewId)).thenReturn(Optional.of(session));
        when(transcriptRepository.findByInterviewIdOrderBySequenceIndexAsc(interviewId))
                .thenReturn(List.of(e1, e2));
        when(questionRepository.countByInterviewId(interviewId)).thenReturn(0L);
        when(questionRepository.save(any(Question.class))).thenAnswer(inv -> {
            Question q = inv.getArgument(0);
            if (q.getId() == null) q.setId(UUID.randomUUID());
            return q;
        });
        when(aiClient.evaluateAnswer(anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenReturn(Map.of(
                        "score", 84.0,
                        "feedback", "Strong architectural clarity.",
                        "strengths", List.of("Outbox pattern"),
                        "weaknesses", List.of("Missing SLA metrics"),
                        "missing_concepts", List.of("Dead-letter queues"),
                        "suggested_improvements", List.of("Mention retry backoff"),
                        "better_explanation", "Add latency targets.",
                        "follow_up_recommended", false
                ));
        when(answerRepository.save(any(Answer.class))).thenAnswer(inv -> inv.getArgument(0));
        when(questionRepository.findByInterviewIdOrderByOrderIndexAsc(interviewId)).thenAnswer(inv -> {
            Question q = new Question();
            q.setId(UUID.fromString("44444444-4444-4444-4444-444444444444"));
            return List.of(q);
        });
        Answer scored = new Answer();
        scored.setAiScore(BigDecimal.valueOf(84.0));
        when(answerRepository.findByQuestionId(UUID.fromString("44444444-4444-4444-4444-444444444444")))
                .thenReturn(Optional.of(scored));
        when(interviewRepository.save(any(Interview.class))).thenAnswer(inv -> inv.getArgument(0));
        when(reportService.getReport(interviewId, userId)).thenReturn(new ReportDto.InterviewReport());

        VoiceDto.VoiceCompleteResponse res = service.completeVoiceSession(interviewId, sessionId, userId, null);

        assertThat(res.getInterview().getStatus()).isEqualTo("COMPLETED");
        assertThat(res.getInterview().getOverallScore()).isEqualByComparingTo("84.00");
        assertThat(session.getStatus()).isEqualTo("ENDED");
        verify(answerRepository).save(argThat(a -> "COMPLETED".equals(a.getEvaluationStatus())));
    }
}
