package com.mockmate.backend.service;

import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.entity.Answer;
import com.mockmate.backend.entity.Interview;
import com.mockmate.backend.entity.Question;
import com.mockmate.backend.repository.AnswerRepository;
import com.mockmate.backend.repository.InterviewRepository;
import com.mockmate.backend.repository.QuestionRepository;
import com.mockmate.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ScoringServiceTest {

    @Test
    void questionScoreFromCriteria() {
        ScoringService s = new ScoringService();
        BigDecimal score = s.computeQuestionScore(List.of(
                BigDecimal.valueOf(5), BigDecimal.valueOf(4), BigDecimal.valueOf(3), BigDecimal.valueOf(5), BigDecimal.valueOf(4)
        ));
        // avg = 4.2 / 5 * 100 = 84
        assertThat(score).isEqualByComparingTo(BigDecimal.valueOf(84));
    }

    @Test
    void interviewScoreAverage() {
        ScoringService s = new ScoringService();
        BigDecimal avg = s.computeInterviewScore(List.of(
                BigDecimal.valueOf(80), BigDecimal.valueOf(90), BigDecimal.valueOf(70)
        ));
        assertThat(avg).isEqualByComparingTo(BigDecimal.valueOf(80));
    }

    @Test
    void clampsOutOfRangeScores() {
        ScoringService s = new ScoringService();
        assertThat(s.clampAndNormalize(BigDecimal.valueOf(150))).isEqualByComparingTo(BigDecimal.valueOf(100));
        assertThat(s.clampAndNormalize(BigDecimal.valueOf(-10))).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(s.clampAndNormalize(null)).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    void emptyInterviewScoreIsZero() {
        ScoringService s = new ScoringService();
        assertThat(s.computeInterviewScore(List.of())).isEqualByComparingTo(BigDecimal.ZERO);
    }
}
