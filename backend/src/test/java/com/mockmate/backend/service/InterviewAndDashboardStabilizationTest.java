package com.mockmate.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.AnswerDto;
import com.mockmate.backend.dto.DashboardDto;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.dto.ReportDto;
import com.mockmate.backend.entity.Answer;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.Question;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.exception.AiServiceException;
import com.mockmate.backend.repository.AnswerRepository;
import com.mockmate.backend.repository.InterviewRepository;
import com.mockmate.backend.repository.QuestionRepository;
import com.mockmate.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InterviewAndDashboardStabilizationTest {

    @Mock
    private InterviewRepository interviewRepository;
    @Mock
    private QuestionRepository questionRepository;
    @Mock
    private AnswerRepository answerRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AiClient aiClient;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private InterviewService interviewService;
    private ReportService reportService;
    private DashboardService dashboardService;

    @BeforeEach
    void setUp() {
        ScoringService scoringService = new ScoringService();
        interviewService = new InterviewService(
                interviewRepository, questionRepository, answerRepository, userRepository,
                aiClient, scoringService, objectMapper
        );
        reportService = new ReportService(interviewRepository, questionRepository, answerRepository, objectMapper);
        dashboardService = new DashboardService(interviewRepository, answerRepository, questionRepository, objectMapper);
    }

    @Test
    void submitAnswerSynthesizesFeedbackAndGeneratesContextualFollowUpWithinLimit() {
        UUID userId = UUID.randomUUID();
        UUID ivId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);

        Interview iv = new Interview();
        iv.setId(ivId);
        iv.setUser(user);
        iv.setJobRole("Backend Engineer");
        iv.setExperienceLevel("Senior");
        iv.setDifficulty("Hard");
        iv.setMaxQuestions(3);
        iv.setStatus(Interview.Status.ACTIVE);

        Question q1 = new Question();
        q1.setId(UUID.randomUUID());
        q1.setInterview(iv);
        q1.setQuestionText("Explain CAP theorem trade-offs.");
        q1.setType("technical");
        q1.setOrderIndex(1);

        Question q2 = new Question();
        q2.setId(UUID.randomUUID());
        q2.setInterview(iv);
        q2.setQuestionText("How do you design an idempotent payment API?");
        q2.setType("technical");
        q2.setOrderIndex(2);

        Question q3 = new Question();
        q3.setId(UUID.randomUUID());
        q3.setInterview(iv);
        q3.setQuestionText("Describe a challenging outage.");
        q3.setType("behavioral");
        q3.setOrderIndex(3);

        when(interviewRepository.findById(ivId)).thenReturn(Optional.of(iv));
        when(questionRepository.findByIdAndInterviewId(q1.getId(), ivId)).thenReturn(Optional.of(q1));
        when(answerRepository.existsByQuestionId(q1.getId())).thenReturn(false, true);
        when(answerRepository.existsByQuestionId(q2.getId())).thenReturn(false);
        when(answerRepository.existsByQuestionId(q3.getId())).thenReturn(false);
        when(answerRepository.save(any(Answer.class))).thenAnswer(inv -> {
            Answer saved = inv.getArgument(0);
            if (saved.getId() == null) saved.setId(UUID.randomUUID());
            return saved;
        });
        when(questionRepository.findByInterviewIdOrderByOrderIndexAsc(ivId)).thenReturn(new ArrayList<>(List.of(q1, q2, q3)));
        when(questionRepository.save(any(Question.class))).thenAnswer(inv -> {
            Question saved = inv.getArgument(0);
            if (saved.getId() == null) saved.setId(UUID.randomUUID());
            return saved;
        });

        when(aiClient.evaluateAnswer(anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenReturn(Map.of(
                        "score", 45,
                        "criteria", Map.of("correctness", 2, "relevance", 2, "completeness", 2, "clarity", 3, "practical_understanding", 2),
                        "strengths", List.of("Mentions network partitions"),
                        "weaknesses", List.of("Omits vector clocks"),
                        "follow_up_recommended", true
                ));
        when(aiClient.generateFollowUp(anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenReturn(Map.of(
                        "follow_up_question", "How do vector clocks detect concurrent writes?",
                        "expected_focus", List.of("Vector clocks")
                ));

        AnswerDto.AnswerSubmitRequest req = new AnswerDto.AnswerSubmitRequest();
        req.setAnswerText("Systems pick AP or CP during partitions.");

        InterviewDto.AnswerSubmissionResult result = interviewService.submitAnswer(ivId, q1.getId(), userId, req);

        assertThat(result.getAnswer().getAiFeedback())
                .contains("Strengths: Mentions network partitions")
                .contains("Weaknesses: Omits vector clocks");
        assertThat(result.getNextQuestion()).isNotNull();
        assertThat(result.getNextQuestion().isFollowUp()).isTrue();
        assertThat(result.getNextQuestion().getOrderIndex()).isEqualTo(2);
        assertThat(result.getNextQuestion().getQuestionText()).isEqualTo("How do vector clocks detect concurrent writes?");
        verify(questionRepository).delete(q3);
    }

    @Test
    void reportClassifiesFollowUpStrictlyByParentQuestion() {
        UUID userId = UUID.randomUUID();
        UUID ivId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        Interview iv = new Interview();
        iv.setId(ivId);
        iv.setUser(user);
        org.springframework.test.util.ReflectionTestUtils.setField(iv, "createdAt", Instant.now());

        Question parent = new Question();
        parent.setId(UUID.randomUUID());
        parent.setInterview(iv);
        parent.setQuestionText("Primary Q1");
        parent.setType("technical");
        parent.setOrderIndex(1);

        Question child = new Question();
        child.setId(UUID.randomUUID());
        child.setInterview(iv);
        child.setParentQuestion(parent);
        child.setQuestionText("Follow-up Q2");
        child.setType("follow_up");
        child.setOrderIndex(2);

        Answer a1 = new Answer();
        a1.setAnswerText("Answer 1");
        a1.setAiScore(BigDecimal.valueOf(50));
        a1.setFollowUpRecommended(true);
        a1.setEvaluationStatus(Answer.EvaluationStatus.COMPLETED);
        a1.setCreatedAt(Instant.now());

        when(interviewRepository.findById(ivId)).thenReturn(Optional.of(iv));
        when(questionRepository.findByInterviewIdOrderByOrderIndexAsc(ivId)).thenReturn(List.of(parent, child));
        when(answerRepository.findByQuestionId(parent.getId())).thenReturn(Optional.of(a1));
        when(answerRepository.findByQuestionId(child.getId())).thenReturn(Optional.empty());

        ReportDto.InterviewReport report = reportService.getReport(ivId, userId);

        assertThat(report.getQuestions()).hasSize(2);
        assertThat(report.getQuestions().get(0).isFollowUp()).isFalse();
        assertThat(report.getQuestions().get(1).isFollowUp()).isTrue();
    }

    @Test
    void dashboardExcludesAbandonedZeroAnswerInterviewsAndReturnsNullWhenZeroScored() {
        UUID userId = UUID.randomUUID();
        Interview abandoned = new Interview();
        abandoned.setId(UUID.randomUUID());
        abandoned.setJobRole("QA Engineer");
        abandoned.setStatus(Interview.Status.COMPLETED);
        abandoned.setOverallScore(BigDecimal.ZERO);
        abandoned.setCompletedAt(Instant.now());

        when(interviewRepository.findCompletedByUserId(userId)).thenReturn(List.of(abandoned));
        when(answerRepository.findByInterviewId(abandoned.getId())).thenReturn(List.of());
        when(questionRepository.countByInterviewId(abandoned.getId())).thenReturn(0L);
        when(answerRepository.findByInterviewUserIdAndAiScoreLessThan(any(), any())).thenReturn(List.of());

        DashboardDto.DashboardResponse dash = dashboardService.getDashboard(userId);
        assertThat(dash.getTotalInterviews()).isZero();
        assertThat(dash.getAverageScore()).isNull();
        assertThat(dash.getProgressOverTime()).isEmpty();
    }

    @Test
    void maxQuestionsOnePreventsFollowUpEvenWhenRecommended() {
        UUID userId = UUID.randomUUID();
        UUID ivId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);

        Interview iv = new Interview();
        iv.setId(ivId);
        iv.setUser(user);
        iv.setJobRole("Backend Engineer");
        iv.setExperienceLevel("Senior");
        iv.setDifficulty("Hard");
        iv.setMaxQuestions(1); // Only 1 question allowed
        iv.setStatus(Interview.Status.ACTIVE);

        Question q1 = new Question();
        q1.setId(UUID.randomUUID());
        q1.setInterview(iv);
        q1.setQuestionText("Explain CAP theorem.");
        q1.setType("technical");
        q1.setOrderIndex(1);

        when(interviewRepository.findById(ivId)).thenReturn(Optional.of(iv));
        when(questionRepository.findByIdAndInterviewId(q1.getId(), ivId)).thenReturn(Optional.of(q1));
        when(answerRepository.existsByQuestionId(q1.getId())).thenReturn(false, true);
        when(answerRepository.save(any(Answer.class))).thenAnswer(inv -> {
            Answer saved = inv.getArgument(0);
            if (saved.getId() == null) saved.setId(UUID.randomUUID());
            return saved;
        });
        when(questionRepository.findByInterviewIdOrderByOrderIndexAsc(ivId))
                .thenReturn(new ArrayList<>(List.of(q1)));

        when(aiClient.evaluateAnswer(anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenReturn(Map.of(
                        "score", 85,
                        "criteria", Map.of("correctness", 4, "relevance", 4, "completeness", 4, "clarity", 4, "practical_understanding", 4),
                        "strengths", List.of("Good answer"),
                        "weaknesses", List.of("Could be longer"),
                        "follow_up_recommended", true, // NVIDIA recommends follow-up
                        "follow_up_question", "Tell me more about CAP."
                ));

        AnswerDto.AnswerSubmitRequest req = new AnswerDto.AnswerSubmitRequest();
        req.setAnswerText("CAP theorem states...");

        InterviewDto.AnswerSubmissionResult result = interviewService.submitAnswer(ivId, q1.getId(), userId, req);

        // Even though AI recommends follow-up, maxQuestions=1 means interview completes
        assertThat(result.isInterviewCompleted()).isTrue();
        assertThat(result.getNextQuestion()).isNull();
        // No follow-up question should be created because maxQuestions=1
        verify(questionRepository, times(0)).save(any(Question.class));
    }

    @Test
    void aiEvaluationFailureDoesNotPrematurelyCompleteInterview() {
        UUID userId = UUID.randomUUID();
        UUID ivId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);

        Interview iv = new Interview();
        iv.setId(ivId);
        iv.setUser(user);
        iv.setJobRole("Backend Engineer");
        iv.setExperienceLevel("Mid");
        iv.setDifficulty("Medium");
        iv.setMaxQuestions(3);
        iv.setStatus(Interview.Status.ACTIVE);

        Question q1 = new Question();
        q1.setId(UUID.randomUUID());
        q1.setInterview(iv);
        q1.setQuestionText("What is Java?");
        q1.setType("opening");
        q1.setOrderIndex(1);

        Question q2 = new Question();
        q2.setId(UUID.randomUUID());
        q2.setInterview(iv);
        q2.setQuestionText("What is Spring Boot?");
        q2.setType("technical");
        q2.setOrderIndex(2);

        when(interviewRepository.findById(ivId)).thenReturn(Optional.of(iv));
        when(questionRepository.findByIdAndInterviewId(q1.getId(), ivId)).thenReturn(Optional.of(q1));
        when(answerRepository.existsByQuestionId(q1.getId())).thenReturn(false, true);
        when(answerRepository.existsByQuestionId(q2.getId())).thenReturn(false);
        when(answerRepository.save(any(Answer.class))).thenAnswer(inv -> {
            Answer saved = inv.getArgument(0);
            if (saved.getId() == null) saved.setId(UUID.randomUUID());
            return saved;
        });
        when(questionRepository.findByInterviewIdOrderByOrderIndexAsc(ivId))
                .thenReturn(new ArrayList<>(List.of(q1, q2)));

        // AI evaluation FAILS
        when(aiClient.evaluateAnswer(anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenThrow(new AiServiceException("AI service unavailable"));

        AnswerDto.AnswerSubmitRequest req = new AnswerDto.AnswerSubmitRequest();
        req.setAnswerText("Java is a programming language.");

        InterviewDto.AnswerSubmissionResult result = interviewService.submitAnswer(ivId, q1.getId(), userId, req);

        // Answer is stored with FAILED status
        assertThat(result.getAnswer().getEvaluationStatus()).isEqualTo("FAILED");
        // Interview continues to next question instead of completing
        assertThat(result.isInterviewCompleted()).isFalse();
        assertThat(result.getNextQuestion()).isNotNull();
        assertThat(result.getNextQuestion().getQuestionText()).isEqualTo("What is Spring Boot?");
    }

    @Test
    void reportExcludesUnansweredQuestionsFromScoreCalculation() {
        UUID userId = UUID.randomUUID();
        UUID ivId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);

        Interview iv = new Interview();
        iv.setId(ivId);
        iv.setUser(user);
        iv.setJobRole("Backend Engineer");
        iv.setExperienceLevel("Senior");
        iv.setDifficulty("Medium");
        iv.setOverallScore(BigDecimal.valueOf(75.0));
        iv.setStatus(Interview.Status.COMPLETED);
        org.springframework.test.util.ReflectionTestUtils.setField(iv, "createdAt", Instant.now());

        Question answeredQ = new Question();
        answeredQ.setId(UUID.randomUUID());
        answeredQ.setInterview(iv);
        answeredQ.setQuestionText("Q1 answered");
        answeredQ.setType("technical");
        answeredQ.setOrderIndex(1);

        Question unansweredQ = new Question();
        unansweredQ.setId(UUID.randomUUID());
        unansweredQ.setInterview(iv);
        unansweredQ.setQuestionText("Q2 unanswered");
        unansweredQ.setType("technical");
        unansweredQ.setOrderIndex(2);

        Answer answered = new Answer();
        answered.setQuestion(answeredQ);
        answered.setInterview(iv);
        answered.setAnswerText("Answer text");
        answered.setAiScore(BigDecimal.valueOf(80.0));
        answered.setEvaluationStatus(Answer.EvaluationStatus.COMPLETED);
        answered.setCreatedAt(Instant.now());

        when(interviewRepository.findById(ivId)).thenReturn(Optional.of(iv));
        when(questionRepository.findByInterviewIdOrderByOrderIndexAsc(ivId))
                .thenReturn(List.of(answeredQ, unansweredQ));
        when(answerRepository.findByQuestionId(answeredQ.getId())).thenReturn(Optional.of(answered));
        when(answerRepository.findByQuestionId(unansweredQ.getId())).thenReturn(Optional.empty());

        ReportDto.InterviewReport report = reportService.getReport(ivId, userId);

        assertThat(report.getTotalQuestions()).isEqualTo(2);
        assertThat(report.getAnsweredQuestions()).isEqualTo(1);
        assertThat(report.getOverallScore()).isEqualByComparingTo(BigDecimal.valueOf(75.0));
        // Only the answered question should appear with score
        assertThat(report.getQuestions()).hasSize(2);
        assertThat(report.getQuestions().get(0).getScore()).isEqualByComparingTo(BigDecimal.valueOf(80.0));
        assertThat(report.getQuestions().get(1).getScore()).isNull();
    }

    @Test
    void dashboardWithMixOfScoredAndUnscoredInterviewsCalculatesCorrectAverage() {
        UUID userId = UUID.randomUUID();

        Interview scored1 = new Interview();
        scored1.setId(UUID.randomUUID());
        scored1.setJobRole("Backend Engineer");
        scored1.setStatus(Interview.Status.COMPLETED);
        scored1.setOverallScore(BigDecimal.valueOf(80.0));
        scored1.setCompletedAt(Instant.now());

        Interview scored2 = new Interview();
        scored2.setId(UUID.randomUUID());
        scored2.setJobRole("Frontend Engineer");
        scored2.setStatus(Interview.Status.COMPLETED);
        scored2.setOverallScore(BigDecimal.valueOf(60.0));
        scored2.setCompletedAt(Instant.now());

        Interview unscored = new Interview();
        unscored.setId(UUID.randomUUID());
        unscored.setJobRole("DevOps Engineer");
        unscored.setStatus(Interview.Status.COMPLETED);
        unscored.setOverallScore(null); // No score - abandoned/incomplete
        unscored.setCompletedAt(Instant.now());

        when(interviewRepository.findCompletedByUserId(userId))
                .thenReturn(List.of(scored1, scored2, unscored));
        when(answerRepository.findByInterviewId(scored1.getId())).thenReturn(List.of(new Answer()));
        when(answerRepository.findByInterviewId(scored2.getId())).thenReturn(List.of(new Answer()));
        when(answerRepository.findByInterviewId(unscored.getId())).thenReturn(List.of());
        when(questionRepository.countByInterviewId(scored1.getId())).thenReturn(3L);
        when(questionRepository.countByInterviewId(scored2.getId())).thenReturn(3L);
        when(questionRepository.countByInterviewId(unscored.getId())).thenReturn(3L);
        when(answerRepository.findByInterviewUserIdAndAiScoreLessThan(any(), any())).thenReturn(List.of());

        DashboardDto.DashboardResponse dash = dashboardService.getDashboard(userId);

        // Total interviews counts only scored interviews (2), average uses same (2)
        assertThat(dash.getTotalInterviews()).isEqualTo(2);
        assertThat(dash.getAverageScore()).isEqualByComparingTo(BigDecimal.valueOf(70.0));
        // Recent interviews should include all 3
        assertThat(dash.getRecentInterviews()).hasSize(3);
    }
}
