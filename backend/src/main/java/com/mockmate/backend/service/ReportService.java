package com.mockmate.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.ReportDto;
import com.mockmate.backend.entity.Answer;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.Question;
import com.mockmate.backend.repository.AnswerRepository;
import com.mockmate.backend.repository.InterviewRepository;
import com.mockmate.backend.repository.QuestionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final InterviewRepository interviewRepository;
    private final QuestionRepository questionRepository;
    private final AnswerRepository answerRepository;
    private final ObjectMapper objectMapper;

    public ReportService(InterviewRepository interviewRepository, QuestionRepository questionRepository,
                         AnswerRepository answerRepository, ObjectMapper objectMapper) {
        this.interviewRepository = interviewRepository;
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public ReportDto.InterviewReport getReport(UUID interviewId, UUID userId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new com.mockmate.backend.exception.ResourceNotFoundException("Interview", "id", interviewId));
        if (!interview.getUser().getId().equals(userId)) {
            throw new com.mockmate.backend.exception.AccessDeniedBusinessException("You do not own this interview");
        }

        List<Question> questions = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interviewId);
        List<ReportDto.QuestionReport> questionReports = new ArrayList<>();
        List<String> weakAreas = new java.util.ArrayList<>();
        List<String> recommendations = new java.util.ArrayList<>();
        List<String> studyTopics = new java.util.ArrayList<>();
        List<String> improvementPlan = new java.util.ArrayList<>();

        for (Question q : questions) {
            Answer answer = answerRepository.findByQuestionId(q.getId()).orElse(null);
            ReportDto.QuestionReport qr = new ReportDto.QuestionReport(
                    q.getId().toString(),
                    q.getQuestionText(),
                    q.getType(),
                    q.getOrderIndex(),
                    answer == null ? null : answer.getAnswerText(),
                    answer == null ? null : answer.getAiScore(),
                    answer == null ? null : answer.getAiFeedback(),
                    answer == null ? List.of() : parseStringList(answer.getStrengthsJson()),
                    answer == null ? List.of() : parseStringList(answer.getWeaknessesJson()),
                    answer == null ? List.of() : parseStringList(answer.getMissingConceptsJson()),
                    answer == null ? List.of() : parseStringList(answer.getImprovementsJson()),
                    answer == null ? null : answer.getBetterExample(),
                    answer != null ? q.getParentQuestion() != null : false,
                    answer == null ? null : answer.getEvaluationStatus(),
                    answer == null ? Map.of() : parseCriteriaMap(answer.getCriteriaJson()),
                    answer == null ? null : answer.getCreatedAt().toString()
            );
            questionReports.add(qr);

            if (answer != null && answer.getAiScore() != null && answer.getAiScore().compareTo(BigDecimal.valueOf(60)) < 0) {
                weakAreas.add(q.getType());
                recommendations.addAll(parseStringList(answer.getImprovementsJson()));
            }

            // Collect study topics from missing concepts
            studyTopics.addAll(parseStringList(answer == null ? "{}" : answer.getMissingConceptsJson()));
            // Collect improvement plan from suggested improvements
            improvementPlan.addAll(parseStringList(answer == null ? "{}" : answer.getImprovementsJson()));
        }

        // Deduplicate
        studyTopics = new ArrayList<>(new LinkedHashSet<>(studyTopics));
        improvementPlan = new ArrayList<>(new LinkedHashSet<>(improvementPlan));

        return new ReportDto.InterviewReport(
                interview.getId().toString(),
                interview.getJobRole(),
                interview.getExperienceLevel(),
                interview.getDifficulty(),
                interview.getInterviewMode(),
                interview.getOverallScore(),
                questions.size(),
                (int) questionReports.stream().filter(qr -> qr.getScore() != null).count(),
                interview.getStartedAt() == null ? null : interview.getStartedAt().toString(),
                interview.getCompletedAt() == null ? null : interview.getCompletedAt().toString(),
                interview.getCreatedAt().toString(),
                questionReports,
                weakAreas,
                recommendations,
                studyTopics,
                improvementPlan
        );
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
}
