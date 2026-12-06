package com.mockmate.backend.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "voice_transcript_entries")
public class VoiceTranscriptEntry {

    public enum Speaker {
        AI, CANDIDATE, SYSTEM
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "voice_session_id", nullable = false)
    private VoiceSession voiceSession;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id")
    private Question question;

    @Column(name = "speaker", nullable = false, length = 20)
    private String speaker;

    @Column(name = "transcript_text", nullable = false, columnDefinition = "text")
    private String transcriptText;

    @Column(name = "realtime_item_id", length = 255)
    private String realtimeItemId;

    @Column(name = "sequence_index", nullable = false)
    private Integer sequenceIndex;

    @Column(name = "is_final", nullable = false)
    private boolean isFinal = true;

    @Column(name = "spoken_at", nullable = false)
    private Instant spokenAt = Instant.now();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public VoiceTranscriptEntry() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public Interview getInterview() { return interview; }
    public void setInterview(Interview interview) { this.interview = interview; }
    public VoiceSession getVoiceSession() { return voiceSession; }
    public void setVoiceSession(VoiceSession voiceSession) { this.voiceSession = voiceSession; }
    public Question getQuestion() { return question; }
    public void setQuestion(Question question) { this.question = question; }
    public String getSpeaker() { return speaker; }
    public void setSpeaker(String speaker) { this.speaker = speaker; }
    public Speaker getSpeakerEnum() { return Speaker.valueOf(speaker); }
    public void setSpeaker(Speaker speaker) { this.speaker = speaker.name(); }
    public String getTranscriptText() { return transcriptText; }
    public void setTranscriptText(String transcriptText) { this.transcriptText = transcriptText; }
    public String getRealtimeItemId() { return realtimeItemId; }
    public void setRealtimeItemId(String realtimeItemId) { this.realtimeItemId = realtimeItemId; }
    public Integer getSequenceIndex() { return sequenceIndex; }
    public void setSequenceIndex(Integer sequenceIndex) { this.sequenceIndex = sequenceIndex; }
    public boolean isFinal() { return isFinal; }
    public void setFinal(boolean isFinal) { this.isFinal = isFinal; }
    public Instant getSpokenAt() { return spokenAt; }
    public void setSpokenAt(Instant spokenAt) { this.spokenAt = spokenAt; }
    public Instant getCreatedAt() { return createdAt; }
}
