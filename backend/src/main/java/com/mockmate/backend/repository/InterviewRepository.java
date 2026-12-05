package com.mockmate.backend.repository;

import com.mockmate.backend.entity.Interview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InterviewRepository extends JpaRepository<Interview, UUID> {

    List<Interview> findByUserIdOrderByCreatedAtDesc(UUID userId);

    @EntityGraph(attributePaths = {"questions", "answers"})
    Optional<Interview> findById(UUID id);

    @Query("""
        SELECT i FROM Interview i
        WHERE i.user.id = :userId AND i.status = 'COMPLETED'
        ORDER BY i.createdAt DESC
    """)
    List<Interview> findCompletedByUserId(@Param("userId") UUID userId);

    boolean existsByIdAndUserId(UUID id, UUID userId);

    long countByUserIdAndStatus(UUID userId, String status);
}
