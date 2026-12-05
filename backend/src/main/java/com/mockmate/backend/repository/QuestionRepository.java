package com.mockmate.backend.repository;

import com.mockmate.backend.entity.Question;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuestionRepository extends JpaRepository<Question, UUID> {

    List<Question> findByInterviewIdOrderByOrderIndexAsc(UUID interviewId);

    Optional<Question> findByIdAndInterviewId(UUID id, UUID interviewId);

    boolean existsByInterviewId(UUID interviewId);

    Long countByInterviewId(UUID interviewId);
}
