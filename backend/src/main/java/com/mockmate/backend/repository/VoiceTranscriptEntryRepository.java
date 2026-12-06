package com.mockmate.backend.repository;

import com.mockmate.backend.entity.VoiceTranscriptEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VoiceTranscriptEntryRepository extends JpaRepository<VoiceTranscriptEntry, UUID> {
    List<VoiceTranscriptEntry> findByInterviewIdOrderBySequenceIndexAsc(UUID interviewId);

    List<VoiceTranscriptEntry> findByVoiceSessionIdOrderBySequenceIndexAsc(UUID voiceSessionId);

    Optional<VoiceTranscriptEntry> findByVoiceSessionIdAndSequenceIndex(UUID voiceSessionId, Integer sequenceIndex);
}
