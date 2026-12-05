package com.mockmate.backend.repository;

import com.mockmate.backend.entity.Answer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AnswerRepository extends JpaRepository<Answer, UUID> {

    Optional<Answer> findByQuestionId(UUID questionId);

    boolean existsByQuestionId(UUID questionId);

    @Query("SELECT a FROM Answer a WHERE a.question.id = :questionId")
    Optional<Answer> findByQuestionIdForUpdate(@Param("questionId") UUID questionId);

    List<Answer> findByInterviewId(UUID interviewId);

    List<Answer> findByInterviewUserIdAndAiScoreLessThan(UUID userId, java.math.BigDecimal threshold);
}
