package com.mockmate.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.DashboardDto;
import com.mockmate.backend.entity.Answer;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.repository.AnswerRepository;
import com.mockmate.backend.repository.InterviewRepository;
import com.mockmate.backend.repository.QuestionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private static final DateTimeFormatter PERIOD_FMT = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final BigDecimal WEAK_THRESHOLD = BigDecimal.valueOf(60);

    private final InterviewRepository interviewRepository;
    private final AnswerRepository answerRepository;
    private final QuestionRepository questionRepository;
    private final ObjectMapper objectMapper;

    public DashboardService(InterviewRepository interviewRepository, AnswerRepository answerRepository,
                            QuestionRepository questionRepository, ObjectMapper objectMapper) {
        this.interviewRepository = interviewRepository;
        this.answerRepository = answerRepository;
        this.questionRepository = questionRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public DashboardDto.DashboardResponse getDashboard(UUID userId) {
        List<Interview> interviews = interviewRepository.findCompletedByUserId(userId);
        List<Interview> scoredInterviews = interviews.stream()
                .filter(i -> i.getOverallScore() != null && !answerRepository.findByInterviewId(i.getId()).isEmpty())
                .collect(Collectors.toList());
        int total = scoredInterviews.size();

        BigDecimal averageScore = null;
        if (!scoredInterviews.isEmpty()) {
            double sum = scoredInterviews.stream()
                    .map(Interview::getOverallScore)
                    .mapToDouble(BigDecimal::doubleValue)
                    .sum();
            averageScore = BigDecimal.valueOf(sum / scoredInterviews.size()).setScale(2, RoundingMode.HALF_UP);
        }

        // Strongest skills: job roles from scored interviews with score >= 75
        List<String> strongestSkills = scoredInterviews.stream()
                .filter(i -> i.getOverallScore().compareTo(BigDecimal.valueOf(75)) >= 0)
                .map(Interview::getJobRole)
                .distinct()
                .collect(Collectors.toList());

        List<DashboardDto.DashboardResponse.InterviewSummaryDto> recent = interviews.stream()
                .limit(10)
                .map(i -> new DashboardDto.DashboardResponse.InterviewSummaryDto(
                        i.getId().toString(),
                        i.getJobRole(),
                        i.getExperienceLevel(),
                        i.getDifficulty(),
                        i.getStatus(),
                        i.getOverallScore(),
                        i.getCompletedAt() == null ? null : i.getCompletedAt().toString(),
                        Math.toIntExact(questionRepository.countByInterviewId(i.getId())),
                        answerRepository.findByInterviewId(i.getId()).size()))
                .collect(Collectors.toList());

        // Progress over time: group scored completed interviews by month
        Map<String, List<BigDecimal>> byMonth = new TreeMap<>();
        for (Interview i : scoredInterviews) {
            if (i.getCompletedAt() != null) {
                String period = i.getCompletedAt().atZone(ZoneId.systemDefault()).format(PERIOD_FMT);
                byMonth.computeIfAbsent(period, k -> new ArrayList<>()).add(i.getOverallScore());
            }
        }
        DashboardDto.DashboardResponse.ProgressPoint[] progress = byMonth.entrySet().stream()
                .map(e -> {
                    List<BigDecimal> scores = e.getValue();
                    double avg = scores.stream().mapToDouble(BigDecimal::doubleValue).average().orElse(0);
                    return new DashboardDto.DashboardResponse.ProgressPoint(
                            e.getKey(),
                            BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP),
                            scores.size());
                })
                .toArray(DashboardDto.DashboardResponse.ProgressPoint[]::new);

        // Weak areas & recommendations from low-scoring answers
        List<Answer> lowScoring = answerRepository.findByInterviewUserIdAndAiScoreLessThan(userId, WEAK_THRESHOLD);
        Set<String> seenWeak = new LinkedHashSet<>();
        Set<String> seenRec = new LinkedHashSet<>();
        for (Answer a : lowScoring) {
            if (a.getQuestion() != null) {
                seenWeak.add(a.getQuestion().getType());
            }
            seenWeak.addAll(parseStringList(a.getMissingConceptsJson()));
            seenRec.addAll(parseStringList(a.getImprovementsJson()));
        }
        List<String> weakAreas = new ArrayList<>(seenWeak);
        List<String> recommendations = new ArrayList<>(seenRec);

        return new DashboardDto.DashboardResponse(
                total,
                averageScore,
                recent,
                progress,
                weakAreas,
                recommendations,
                strongestSkills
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
}
