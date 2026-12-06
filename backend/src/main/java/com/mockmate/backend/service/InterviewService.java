package com.mockmate.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.AnswerDto;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.dto.InterviewDto.InterviewStartResult;
import com.mockmate.backend.dto.InterviewDto.AnswerSubmissionResult;
import com.mockmate.backend.entity.Answer;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.Profile;
import com.mockmate.backend.entity.Question;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.repository.AnswerRepository;
import com.mockmate.backend.repository.InterviewRepository;
import com.mockmate.backend.repository.QuestionRepository;
import com.mockmate.backend.repository.UserRepository;
import com.mockmate.backend.exception.AccessDeniedBusinessException;
import com.mockmate.backend.exception.AiServiceException;
import com.mockmate.backend.exception.ResourceNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class InterviewService {

    private static final Logger log = LoggerFactory.getLogger(InterviewService.class);

    private final InterviewRepository interviewRepository;
    private final QuestionRepository questionRepository;
    private final AnswerRepository answerRepository;
    private final UserRepository userRepository;
    private final AiClient aiClient;
    private final ScoringService scoringService;
    private final ObjectMapper objectMapper;

    public InterviewService(InterviewRepository interviewRepository, QuestionRepository questionRepository,
                            AnswerRepository answerRepository, UserRepository userRepository,
                            AiClient aiClient, ScoringService scoringService, ObjectMapper objectMapper) {
        this.interviewRepository = interviewRepository;
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
        this.userRepository = userRepository;
        this.aiClient = aiClient;
        this.scoringService = scoringService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public InterviewDto.InterviewResponse createInterview(UUID userId, InterviewDto.InterviewRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        Interview interview = new Interview();
        interview.setUser(user);
        interview.setJobRole(request.getJobRole());
        interview.setExperienceLevel(request.getExperienceLevel());
        interview.setDifficulty(request.getDifficulty());
        interview.setDurationMinutes(request.getDurationMinutes());
        interview.setMaxQuestions(request.getMaxQuestions());
        String rawMode = request.getInterviewMode() == null ? "TEXT" : request.getInterviewMode().trim().toUpperCase();
        if (!"TEXT".equals(rawMode) && !"VOICE".equals(rawMode)) {
            throw new IllegalArgumentException("interviewMode must be TEXT or VOICE");
        }
        interview.setInterviewMode(rawMode);
        interview.setStatus(Interview.Status.CREATED);
        interview = interviewRepository.save(interview);
        log.info("Interview created: {} for user {}", interview.getId(), userId);
        return mapResponse(interview);
    }

    @Transactional(readOnly = true)
    public InterviewDto.InterviewResponse getInterview(UUID interviewId, UUID userId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview", "id", interviewId));
        if (!interview.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this interview");
        }
        return mapResponse(interview);
    }

    @Transactional(readOnly = true)
    public List<InterviewDto.InterviewSummary> listInterviews(UUID userId) {
        return interviewRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::mapSummary)
                .collect(Collectors.toList());
    }

    @Transactional
    public InterviewStartResult startInterview(UUID interviewId, UUID userId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview", "id", interviewId));
        if (!interview.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this interview");
        }
        if (interview.getInterviewModeEnum() == Interview.Mode.VOICE) {
            throw new com.mockmate.backend.exception.BusinessException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Voice interviews must be started through the voice session endpoint",
                    "VOICE_MODE_REQUIRES_VOICE_SESSION");
        }
        if (interview.getStatusEnum() != Interview.Status.CREATED) {
            throw new com.mockmate.backend.exception.BusinessException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Interview is already " + interview.getStatus(), "INTERVIEW_NOT_CREATED");
        }

        UUID ownerUserId = interview.getUser().getId();
        User user = userRepository.findById(ownerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", ownerUserId));
        Profile profile = user.getProfile();
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("job_role", interview.getJobRole());
        context.put("experience_level", interview.getExperienceLevel());
        context.put("difficulty", interview.getDifficulty());
        if (profile != null) {
            context.put("target_role", profile.getTargetRole());
            context.put("preferences", profile.getPreferencesJson());
        }
        Map<String, Object> aiResult;
        try {
            aiResult = aiClient.generateQuestions(
                    interview.getJobRole(), interview.getExperienceLevel(), interview.getDifficulty(),
                    interview.getMaxQuestions(), profileSkills(interview.getUser().getId()), context);
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            throw new AiServiceException("Failed to generate opening questions", e);
        }

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> questions = (List<Map<String, Object>>) aiResult.getOrDefault("questions", List.of());
        int count = Math.min(questions.size(), interview.getMaxQuestions());
        int order = 1;
        for (int i = 0; i < count; i++) {
            Question q = new Question();
            q.setInterview(interview);
            q.setQuestionText((String) questions.get(i).getOrDefault("question_text", ""));
            q.setType((String) questions.get(i).getOrDefault("question_type", "opening"));
            q.setOrderIndex(order++);
            q.setExpectedFocusJson(toJsonString(parseListFromObject(questions.get(i).getOrDefault("expected_focus", List.of()))));
            q.setAiMetadataJson(toJson(questions.get(i)));
            questionRepository.save(q);
        }

        interview.setStatus(Interview.Status.ACTIVE);
        interview.setStartedAt(Instant.now());
        interview = interviewRepository.save(interview);

        Question first = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interview.getId()).stream()
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No questions generated"));
        return new InterviewStartResult(mapResponse(interview), mapQuestion(first));
    }

    @Transactional
    public AnswerSubmissionResult submitAnswer(UUID interviewId, UUID questionId, UUID userId,
                                               AnswerDto.AnswerSubmitRequest request) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview", "id", interviewId));
        if (!interview.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this interview");
        }
        if (interview.getStatusEnum() != Interview.Status.ACTIVE) {
            throw new com.mockmate.backend.exception.BusinessException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Interview is not active", "INTERVIEW_NOT_ACTIVE");
        }

        Question question = questionRepository.findByIdAndInterviewId(questionId, interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Question", "id", questionId));

        // Idempotency: one answer per question
        if (answerRepository.existsByQuestionId(questionId)) {
            Answer existing = answerRepository.findByQuestionId(questionId).orElseThrow();
            return buildSubmissionResult(interview, existing, null);
        }

        Answer answer = new Answer();
        answer.setQuestion(question);
        answer.setInterview(interview);
        answer.setAnswerText(request.getAnswerText());
        answer.setEvaluationStatus(Answer.EvaluationStatus.PENDING);
        answer.setCreatedAt(Instant.now());
        answer = answerRepository.save(answer);

        BigDecimal score;
        Map<String, Object> evaluation;
        try {
            evaluation = aiClient.evaluateAnswer(
                    question.getQuestionText(), request.getAnswerText(),
                    expectedFocusJson(question), interview.getJobRole(), interview.getExperienceLevel());
        } catch (Exception e) {
            log.warn("AI evaluation failed for answer {}: {}", answer.getId(), e.getMessage());
            answer.setEvaluationStatus(Answer.EvaluationStatus.FAILED);
            answer.setEvaluationError(e.getMessage());
            answerRepository.save(answer);
            Question nextQuestion = decideNextQuestion(interview, question, answer);
            if (nextQuestion == null) {
                completeInterview(interview);
                return buildSubmissionResult(interview, answer, null);
            }
            return buildSubmissionResult(interview, answer, nextQuestion);
        }

        score = normalizeScore(evaluation);
        answer.setAiScore(score);
        answer.setStrengthsJson(toJsonString(parseListFromObject(evaluation.getOrDefault("strengths", List.of()))));
        answer.setWeaknessesJson(toJsonString(parseListFromObject(evaluation.getOrDefault("weaknesses", List.of()))));
        answer.setMissingConceptsJson(toJsonString(parseListFromObject(evaluation.getOrDefault("missing_concepts", List.of()))));
        answer.setImprovementsJson(toJsonString(parseListFromObject(evaluation.getOrDefault("suggested_improvements", List.of()))));
        answer.setBetterExample((String) evaluation.getOrDefault("better_explanation", ""));
        answer.setFollowUpRecommended(Boolean.TRUE.equals(evaluation.getOrDefault("follow_up_recommended", false)));
        answer.setEvaluationStatus(Answer.EvaluationStatus.COMPLETED);
        answer.setCriteriaJson(toJson(evaluation.getOrDefault("criteria", Map.of())));

        String rawFeedback = (String) evaluation.getOrDefault("feedback", "");
        if (rawFeedback == null || rawFeedback.isBlank()) {
            StringBuilder fb = new StringBuilder();
            List<String> strengths = parseStringList(answer.getStrengthsJson());
            List<String> weaknesses = parseStringList(answer.getWeaknessesJson());
            if (!strengths.isEmpty()) {
                fb.append("Strengths: ").append(String.join(", ", strengths)).append(". ");
            }
            if (!weaknesses.isEmpty()) {
                fb.append("Weaknesses: ").append(String.join(", ", weaknesses)).append(". ");
            }
            rawFeedback = fb.isEmpty()
                    ? "Evaluation completed. See detailed criteria and suggestions below."
                    : fb.toString().trim();
        }
        answer.setAiFeedback(rawFeedback);
        answer = answerRepository.save(answer);

        Question nextQuestion = decideNextQuestion(interview, question, answer);
        if (nextQuestion == null) {
            completeInterview(interview);
            return buildSubmissionResult(interview, answer, null);
        }
        return buildSubmissionResult(interview, answer, nextQuestion);
    }

    @Transactional
    public InterviewDto.InterviewResponse endInterview(UUID interviewId, UUID userId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview", "id", interviewId));
        if (!interview.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this interview");
        }
        if (interview.getStatusEnum() == Interview.Status.COMPLETED) {
            return mapResponse(interview);
        }
        completeInterview(interview);
        return mapResponse(interview);
    }

    /* ---------------------------------------------------------------- private */

    private Question decideNextQuestion(Interview interview, Question current, Answer answer) {
        List<Question> all = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interview.getId());
        long answeredCount = all.stream()
                .filter(q -> answerRepository.existsByQuestionId(q.getId()))
                .count();
        long followUpCount = all.stream()
                .filter(q -> q.getParentQuestion() != null)
                .count();
        List<Question> trailingPreGenerated = all.stream()
                .filter(q -> !q.getId().equals(current.getId())
                        && q.getParentQuestion() == null
                        && !answerRepository.existsByQuestionId(q.getId()))
                .collect(Collectors.toList());

        if (Boolean.TRUE.equals(answer.isFollowUpRecommended())
                && followUpCount < 2
                && answeredCount < interview.getMaxQuestions()
                && (all.size() < interview.getMaxQuestions() || !trailingPreGenerated.isEmpty())) {
            try {
                Map<String, Object> followUp = aiClient.generateFollowUp(
                        current.getQuestionText(), answer.getAnswerText(),
                        answer.getAiFeedback(), interview.getJobRole(), interview.getExperienceLevel());
                String text = (String) followUp.getOrDefault("follow_up_question", "");
                if (text != null && !text.isBlank()) {
                    UUID removedId = null;
                    if (all.size() >= interview.getMaxQuestions() && !trailingPreGenerated.isEmpty()) {
                        Question trailing = trailingPreGenerated.get(trailingPreGenerated.size() - 1);
                        final UUID trailingId = trailing.getId();
                        removedId = trailingId;
                        if (interview.getQuestions() != null) {
                            interview.getQuestions().removeIf(q -> trailingId.equals(q.getId()));
                        }
                        questionRepository.delete(trailing);
                        questionRepository.flush();
                    }

                    int insertOrder = current.getOrderIndex() + 1;
                    for (Question q : all) {
                        if ((removedId == null || !removedId.equals(q.getId()))
                                && q.getOrderIndex() >= insertOrder
                                && !answerRepository.existsByQuestionId(q.getId())) {
                            q.setOrderIndex(q.getOrderIndex() + 1);
                            questionRepository.save(q);
                        }
                    }

                    Question fq = new Question();
                    fq.setInterview(interview);
                    fq.setParentQuestion(current);
                    fq.setQuestionText(text);
                    fq.setType("follow_up");
                    fq.setOrderIndex(insertOrder);
                    fq.setExpectedFocusJson(toJsonString(parseListFromObject(followUp.getOrDefault("expected_focus", List.of()))));
                    fq.setAiMetadataJson(toJson(followUp));
                    return questionRepository.save(fq);
                }
            } catch (Exception e) {
                log.warn("Follow-up generation failed: {}", e.getMessage());
            }
        }

        List<Question> refreshed = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interview.getId());
        return refreshed.stream()
                .filter(q -> !answerRepository.existsByQuestionId(q.getId()))
                .findFirst()
                .orElse(null);
    }

    private void completeInterview(Interview interview) {
        List<Question> questions = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interview.getId());
        List<BigDecimal> scores = questions.stream()
                .map(q -> answerRepository.findByQuestionId(q.getId())
                        .map(Answer::getAiScore)
                        .orElse(null))
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toList());
        BigDecimal overall = scoringService.computeInterviewScore(scores);
        interview.setOverallScore(overall);
        interview.setStatus(Interview.Status.COMPLETED);
        interview.setCompletedAt(Instant.now());
        interviewRepository.save(interview);
        log.info("Interview completed: {} score {}", interview.getId(), overall);
    }

    private BigDecimal normalizeScore(Map<String, Object> evaluation) {
        Object raw = evaluation.get("score");
        BigDecimal score;
        if (raw == null) {
            @SuppressWarnings("unchecked")
            Map<String, Object> criteria = (Map<String, Object>) evaluation.getOrDefault("criteria", Map.of());
            double sum = criteria.values().stream()
                    .mapToDouble(v -> {
                        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception ex) { return 0; }
                    })
                    .sum();
            int n = criteria.size();
            score = n > 0 ? BigDecimal.valueOf(sum / n * 20.0) : BigDecimal.ZERO;
        } else {
            score = new BigDecimal(String.valueOf(raw));
        }
        return scoringService.clampAndNormalize(score);
    }

    private String expectedFocusJson(Question question) {
        return question.getExpectedFocusJson();
    }

    @SuppressWarnings("unchecked")
    private List<String> profileSkills(UUID userId) {
        var userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return List.of();
        }
        var profile = userOpt.get().getProfile();
        if (profile == null) {
            return List.of();
        }
        var skillsJson = profile.getSkillsJson();
        return parseStringList(skillsJson);
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String toJsonString(List<String> values) {
        if (values == null) {
            return "[]";
        }
        try {
            return objectMapper.writeValueAsString(values);
        } catch (Exception e) {
            return "[]";
        }
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return "{}";
        }
    }

    @SuppressWarnings("unchecked")
    private List<String> parseListFromObject(Object value) {
        if (value == null) {
            return List.of();
        }
        if (value instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return parseStringList(String.valueOf(value));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseCriteriaMap(String json) {
        if (json == null || json.isBlank() || "{}".equals(json)) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            return Map.of();
        }
    }

    private InterviewDto.InterviewResponse mapResponse(Interview i) {
        return new InterviewDto.InterviewResponse(
                i.getId().toString(), i.getJobRole(), i.getExperienceLevel(), i.getDifficulty(),
                i.getDurationMinutes(), i.getMaxQuestions(), i.getStatus(), i.getInterviewMode(), i.getOverallScore(),
                i.getStartedAt() == null ? null : i.getStartedAt().toString(),
                i.getCompletedAt() == null ? null : i.getCompletedAt().toString(),
                i.getCreatedAt() == null ? null : i.getCreatedAt().toString()
        );
    }

    private InterviewDto.InterviewSummary mapSummary(Interview i) {
        long qCount = questionRepository.countByInterviewId(i.getId());
        long aCount = answerRepository.findByInterviewId(i.getId()).size();
        return new InterviewDto.InterviewSummary(
                i.getId().toString(), i.getJobRole(), i.getExperienceLevel(), i.getDifficulty(),
                i.getStatus(), i.getInterviewMode(), i.getOverallScore(),
                i.getCompletedAt() == null ? null : i.getCompletedAt().toString(),
                (int) qCount, (int) aCount
        );
    }

    private InterviewDto.QuestionSummary mapQuestion(Question q) {
        return new InterviewDto.QuestionSummary(
                q.getId().toString(), q.getQuestionText(), q.getType(), q.getOrderIndex(), q.getParentQuestion() != null
        );
    }

    private AnswerSubmissionResult buildSubmissionResult(Interview interview, Answer answer, Question nextQuestion) {
        return new AnswerSubmissionResult(
                mapAnswer(answer),
                nextQuestion == null ? null : mapQuestion(nextQuestion),
                nextQuestion == null
        );
    }

    private AnswerDto.AnswerResponse mapAnswer(Answer a) {
        return new AnswerDto.AnswerResponse(
                a.getId().toString(), a.getQuestion().getId().toString(), a.getAnswerText(),
                a.getAiScore(), a.getAiFeedback(), parseStringList(a.getStrengthsJson()),
                parseStringList(a.getWeaknessesJson()), parseStringList(a.getMissingConceptsJson()),
                parseStringList(a.getImprovementsJson()), a.getBetterExample(),
                a.isFollowUpRecommended(), a.getEvaluationStatus(),
                parseCriteriaMap(a.getCriteriaJson()), a.getCreatedAt().toString()
        );
    }
}
