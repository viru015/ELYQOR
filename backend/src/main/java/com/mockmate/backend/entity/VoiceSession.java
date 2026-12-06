package com.mockmate.backend.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "voice_sessions")
public class VoiceSession {

    public enum Status {
        CREATED, ACTIVE, ENDED, EXPIRED, FAILED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "provider", nullable = false, length = 50)
    private String provider = "openai-realtime";

    @Column(name = "model", nullable = false, length = 100)
    private String model;

    @Column(name = "voice", nullable = false, length = 50)
    private String voice;

    @Column(name = "status", nullable = false, length = 30)
    private String status = Status.CREATED.name();

    @Column(name = "realtime_session_id", length = 255)
    private String realtimeSessionId;

    @Column(name = "ephemeral_expires_at")
    private Instant ephemeralExpiresAt;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "duration_limit_seconds", nullable = false)
    private Integer durationLimitSeconds;

    @Column(name = "error_message", columnDefinition = "text")
    private String errorMessage;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public VoiceSession() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public Interview getInterview() { return interview; }
    public void setInterview(Interview interview) { this.interview = interview; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public String getVoice() { return voice; }
    public void setVoice(String voice) { this.voice = voice; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Status getStatusEnum() { return Status.valueOf(status); }
    public void setStatus(Status status) { this.status = status.name(); }
    public String getRealtimeSessionId() { return realtimeSessionId; }
    public void setRealtimeSessionId(String realtimeSessionId) { this.realtimeSessionId = realtimeSessionId; }
    public Instant getEphemeralExpiresAt() { return ephemeralExpiresAt; }
    public void setEphemeralExpiresAt(Instant ephemeralExpiresAt) { this.ephemeralExpiresAt = ephemeralExpiresAt; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }
    public Integer getDurationLimitSeconds() { return durationLimitSeconds; }
    public void setDurationLimitSeconds(Integer durationLimitSeconds) { this.durationLimitSeconds = durationLimitSeconds; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
