package com.mockmate.backend.repository;

import com.mockmate.backend.entity.VoiceSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VoiceSessionRepository extends JpaRepository<VoiceSession, UUID> {
    Optional<VoiceSession> findByIdAndInterviewId(UUID id, UUID interviewId);

    Optional<VoiceSession> findFirstByInterviewIdAndStatusInOrderByCreatedAtDesc(
            UUID interviewId, List<String> statuses);

    List<VoiceSession> findByInterviewIdOrderByCreatedAtDesc(UUID interviewId);
}
