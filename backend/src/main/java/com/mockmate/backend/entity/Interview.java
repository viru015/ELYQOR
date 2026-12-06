package com.mockmate.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.OneToMany;

@Entity
@Table(name = "interviews")
public class Interview {

    public enum Mode {
        TEXT, VOICE
    }

    public enum Status {
        CREATED, ACTIVE, COMPLETED, ABANDONED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "job_role", nullable = false, length = 255)
    @NotBlank
    private String jobRole;

    @Column(name = "experience_level", nullable = false, length = 50)
    @NotBlank
    private String experienceLevel;

    @Column(name = "difficulty", nullable = false, length = 50)
    @NotBlank
    private String difficulty;

    @Column(name = "duration_minutes", nullable = false)
    @Positive
    @PositiveOrZero
    private Integer durationMinutes;

    @Column(name = "max_questions", nullable = false)
    @Positive
    private Integer maxQuestions;

    @Column(name = "status", nullable = false, length = 30)
    private String status = Status.CREATED.name();

    @Column(name = "interview_mode", nullable = false, length = 20)
    private String interviewMode = Mode.TEXT.name();

    @Column(name = "voice_provider", length = 50)
    private String voiceProvider;

    @Column(name = "voice_model", length = 100)
    private String voiceModel;

    @Column(name = "overall_score", precision = 5, scale = 2)
    @DecimalMin("0")
    @DecimalMax("100")
    private BigDecimal overallScore;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "interview", fetch = FetchType.LAZY)
    @BatchSize(size = 20)
    private List<Question> questions;

    @OneToMany(mappedBy = "interview", fetch = FetchType.LAZY)
    @BatchSize(size = 20)
    private List<Answer> answers;

    public Interview() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getJobRole() { return jobRole; }
    public void setJobRole(String jobRole) { this.jobRole = jobRole; }
    public String getExperienceLevel() { return experienceLevel; }
    public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
    public Integer getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }
    public Integer getMaxQuestions() { return maxQuestions; }
    public void setMaxQuestions(Integer maxQuestions) { this.maxQuestions = maxQuestions; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getOverallScore() { return overallScore; }
    public void setOverallScore(BigDecimal overallScore) { this.overallScore = overallScore; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public List<Question> getQuestions() { return questions; }
    public List<Answer> getAnswers() { return answers; }

    public Status getStatusEnum() {
        return Status.valueOf(status);
    }

    public void setStatus(Status status) {
        this.status = status.name();
    }

    public String getInterviewMode() { return interviewMode; }
    public void setInterviewMode(String interviewMode) { this.interviewMode = interviewMode != null ? interviewMode : Mode.TEXT.name(); }
    public Mode getInterviewModeEnum() { return Mode.valueOf(interviewMode); }
    public void setInterviewMode(Mode mode) { this.interviewMode = mode.name(); }

    public String getVoiceProvider() { return voiceProvider; }
    public void setVoiceProvider(String voiceProvider) { this.voiceProvider = voiceProvider; }
    public String getVoiceModel() { return voiceModel; }
    public void setVoiceModel(String voiceModel) { this.voiceModel = voiceModel; }
}
