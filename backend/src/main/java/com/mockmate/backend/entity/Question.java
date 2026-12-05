package com.mockmate.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "questions")
public class Question {

    public enum Type {
        OPENING, TECHNICAL, BEHAVIORAL, FOLLOW_UP
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_question_id")
    private Question parentQuestion;

    @Column(name = "question_text", nullable = false, columnDefinition = "text")
    @NotBlank
    private String questionText;

    @Column(name = "question_type", nullable = false, length = 30)
    private String type;

    @Column(name = "order_index", nullable = false)
    private Integer orderIndex;

    @Column(name = "expected_focus", columnDefinition = "text", nullable = false)
    private String expectedFocusJson = "[]";

    @Column(name = "ai_metadata", columnDefinition = "text", nullable = false)
    private String aiMetadataJson = "{}";

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public Question() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public Interview getInterview() { return interview; }
    public void setInterview(Interview interview) { this.interview = interview; }
    public Question getParentQuestion() { return parentQuestion; }
    public void setParentQuestion(Question parentQuestion) { this.parentQuestion = parentQuestion; }
    public String getQuestionText() { return questionText; }
    public void setQuestionText(String questionText) { this.questionText = questionText; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public Integer getOrderIndex() { return orderIndex; }
    public void setOrderIndex(Integer orderIndex) { this.orderIndex = orderIndex; }
    public String getExpectedFocusJson() { return expectedFocusJson; }
    public void setExpectedFocusJson(String expectedFocusJson) { this.expectedFocusJson = expectedFocusJson != null ? expectedFocusJson : "[]"; }
    public String getAiMetadataJson() { return aiMetadataJson; }
    public void setAiMetadataJson(String aiMetadataJson) { this.aiMetadataJson = aiMetadataJson != null ? aiMetadataJson : "{}"; }
    public Instant getCreatedAt() { return createdAt; }

    public Type getTypeEnum() {
        return Type.valueOf(type.toUpperCase());
    }

    public void setType(Type type) {
        this.type = type.name();
    }
}
