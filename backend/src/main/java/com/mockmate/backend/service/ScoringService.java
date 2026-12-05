package com.mockmate.backend.service;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class ScoringService {

    /**
     * Documented scoring formula (deterministic, backend-owned):
     *
     * Each answer is evaluated by the AI service on five criteria, each scored 0-5:
     *   1. Technical correctness
     *   2. Relevance to the question
     *   3. Completeness
     *   4. Clarity of communication
     *   5. Practical understanding
     *
     * Question score = (average of the 5 criteria / 5) * 100  => 0-100 scale.
     * Interview overall score = average of all answered question scores  => 0-100 scale.
     *
     * All AI-supplied scores are validated and clamped to range; the backend
     * computation is authoritative so results are reproducible.
     */

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal FIVE = BigDecimal.valueOf(5);

    public BigDecimal computeQuestionScore(List<BigDecimal> criteriaScores) {
        if (criteriaScores == null || criteriaScores.isEmpty()) {
            return BigDecimal.ZERO;
        }
        BigDecimal sum = criteriaScores.stream()
                .map(this::clampZeroToFive)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal avg = sum.divide(BigDecimal.valueOf(criteriaScores.size()), 4, RoundingMode.HALF_UP);
        return avg.divide(FIVE, 4, RoundingMode.HALF_UP).multiply(HUNDRED);
    }

    public BigDecimal computeInterviewScore(List<BigDecimal> questionScores) {
        if (questionScores == null || questionScores.isEmpty()) {
            return BigDecimal.ZERO;
        }
        BigDecimal sum = questionScores.stream()
                .map(BigDecimal::doubleValue)
                .filter(d -> d >= 0)
                .map(BigDecimal::valueOf)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(questionScores.size()), 2, RoundingMode.HALF_UP);
    }

    /**
     * Clamp an AI-supplied score (expected 0-100) to valid range and round to 2 decimals.
     */
    public BigDecimal clampAndNormalize(BigDecimal score) {
        if (score == null) {
            return BigDecimal.ZERO;
        }
        score = score.setScale(2, RoundingMode.HALF_UP);
        if (score.compareTo(BigDecimal.ZERO) < 0) return BigDecimal.ZERO;
        if (score.compareTo(HUNDRED) > 0) return HUNDRED;
        return score;
    }

    private BigDecimal clampZeroToFive(BigDecimal value) {
        if (value == null) return BigDecimal.ZERO;
        BigDecimal v = value.setScale(2, RoundingMode.HALF_UP);
        if (v.compareTo(BigDecimal.ZERO) < 0) return BigDecimal.ZERO;
        if (v.compareTo(FIVE) > 0) return FIVE;
        return v;
    }
}
