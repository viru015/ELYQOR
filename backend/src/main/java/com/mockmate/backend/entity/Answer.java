package com.mockmate.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "answers")
public class Answer {

    public enum EvaluationStatus {
        PENDING, COMPLETED, FAILED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @Column(name = "answer_text", nullable = false, columnDefinition = "text")
    @NotBlank
    private String answerText;

    @Column(name = "ai_score", precision = 5, scale = 2)
    @DecimalMin("0")
    @DecimalMax("100")
    private BigDecimal aiScore;

    @Column(name = "ai_feedback", columnDefinition = "text")
    private String aiFeedback;

    @Column(name = "strengths", columnDefinition = "text", nullable = false)
    private String strengthsJson = "[]";

    @Column(name = "weaknesses", columnDefinition = "text", nullable = false)
    private String weaknessesJson = "[]";

    @Column(name = "missing_concepts", columnDefinition = "text", nullable = false)
    private String missingConceptsJson = "[]";

    @Column(name = "improvements", columnDefinition = "text", nullable = false)
    private String improvementsJson = "[]";

    @Column(name = "better_example", columnDefinition = "text")
    private String betterExample;

    @Column(name = "follow_up_recommended", nullable = false)
    private boolean followUpRecommended = false;

    @Column(name = "evaluation_status", nullable = false, length = 30)
    private String evaluationStatus = EvaluationStatus.PENDING.name();

    @Column(name = "criteria_json", columnDefinition = "text", nullable = false)
    private String criteriaJson = "{}";

    @Column(name = "evaluation_error", columnDefinition = "text")
    private String evaluationError;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Answer() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public Question getQuestion() { return question; }
    public void setQuestion(Question question) { this.question = question; }
    public Interview getInterview() { return interview; }
    public void setInterview(Interview interview) { this.interview = interview; }
    public String getAnswerText() { return answerText; }
    public void setAnswerText(String answerText) { this.answerText = answerText; }
    public BigDecimal getAiScore() { return aiScore; }
    public void setAiScore(BigDecimal aiScore) { this.aiScore = aiScore; }
    public String getAiFeedback() { return aiFeedback; }
    public void setAiFeedback(String aiFeedback) { this.aiFeedback = aiFeedback; }
    public String getStrengthsJson() { return strengthsJson; }
    public void setStrengthsJson(String strengthsJson) { this.strengthsJson = strengthsJson != null ? strengthsJson : "[]"; }
    public String getWeaknessesJson() { return weaknessesJson; }
    public void setWeaknessesJson(String weaknessesJson) { this.weaknessesJson = weaknessesJson != null ? weaknessesJson : "[]"; }
    public String getMissingConceptsJson() { return missingConceptsJson; }
    public void setMissingConceptsJson(String missingConceptsJson) { this.missingConceptsJson = missingConceptsJson != null ? missingConceptsJson : "[]"; }
    public String getImprovementsJson() { return improvementsJson; }
    public void setImprovementsJson(String improvementsJson) { this.improvementsJson = improvementsJson != null ? improvementsJson : "[]"; }
    public String getBetterExample() { return betterExample; }
    public void setBetterExample(String betterExample) { this.betterExample = betterExample; }
    public boolean isFollowUpRecommended() { return followUpRecommended; }
    public void setFollowUpRecommended(boolean followUpRecommended) { this.followUpRecommended = followUpRecommended; }
    public String getEvaluationStatus() { return evaluationStatus; }
    public void setEvaluationStatus(String evaluationStatus) { this.evaluationStatus = evaluationStatus; }
    public String getEvaluationError() { return evaluationError; }
    public void setEvaluationError(String evaluationError) { this.evaluationError = evaluationError; }
    public String getCriteriaJson() { return criteriaJson; }
    public void setCriteriaJson(String criteriaJson) { this.criteriaJson = criteriaJson != null ? criteriaJson : "{}"; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public EvaluationStatus getEvaluationStatusEnum() {
        return EvaluationStatus.valueOf(evaluationStatus);
    }

    public void setEvaluationStatus(EvaluationStatus evaluationStatus) {
        this.evaluationStatus = evaluationStatus.name();
    }
}
