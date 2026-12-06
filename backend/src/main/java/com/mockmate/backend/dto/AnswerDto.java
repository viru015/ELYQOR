package com.mockmate.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class AnswerDto {

    public static class AnswerSubmitRequest {
        @NotBlank
        @Size(max = 5000)
        private String answerText;

        public String getAnswerText() { return answerText; }
        public void setAnswerText(String answerText) { this.answerText = answerText; }
    }

    public static class AnswerResponse {
        private String id;
        private String questionId;
        private String answerText;
        private BigDecimal aiScore;
        private String aiFeedback;
        private List<String> strengths;
        private List<String> weaknesses;
        private List<String> missingConcepts;
        private List<String> improvements;
        private String betterExample;
        private boolean followUpRecommended;
        private String evaluationStatus;
        private Map<String, Object> criteria;
        private String createdAt;

        public AnswerResponse() {}

        public AnswerResponse(String id, String questionId, String answerText, BigDecimal aiScore,
                              String aiFeedback, List<String> strengths, List<String> weaknesses,
                              List<String> missingConcepts, List<String> improvements,
                              String betterExample, boolean followUpRecommended,
                              String evaluationStatus, Map<String, Object> criteria, String createdAt) {
            this.id = id;
            this.questionId = questionId;
            this.answerText = answerText;
            this.aiScore = aiScore;
            this.aiFeedback = aiFeedback;
            this.strengths = strengths;
            this.weaknesses = weaknesses;
            this.missingConcepts = missingConcepts;
            this.improvements = improvements;
            this.betterExample = betterExample;
            this.followUpRecommended = followUpRecommended;
            this.evaluationStatus = evaluationStatus;
            this.criteria = criteria != null ? criteria : Map.of();
            this.createdAt = createdAt;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getQuestionId() { return questionId; }
        public void setQuestionId(String questionId) { this.questionId = questionId; }
        public String getAnswerText() { return answerText; }
        public void setAnswerText(String answerText) { this.answerText = answerText; }
        public BigDecimal getAiScore() { return aiScore; }
        public void setAiScore(BigDecimal aiScore) { this.aiScore = aiScore; }
        public String getAiFeedback() { return aiFeedback; }
        public void setAiFeedback(String aiFeedback) { this.aiFeedback = aiFeedback; }
        public List<String> getStrengths() { return strengths; }
        public void setStrengths(List<String> strengths) { this.strengths = strengths; }
        public List<String> getWeaknesses() { return weaknesses; }
        public void setWeaknesses(List<String> weaknesses) { this.weaknesses = weaknesses; }
        public List<String> getMissingConcepts() { return missingConcepts; }
        public void setMissingConcepts(List<String> missingConcepts) { this.missingConcepts = missingConcepts; }
        public List<String> getImprovements() { return improvements; }
        public void setImprovements(List<String> improvements) { this.improvements = improvements; }
        public String getBetterExample() { return betterExample; }
        public void setBetterExample(String betterExample) { this.betterExample = betterExample; }
        public boolean isFollowUpRecommended() { return followUpRecommended; }
        public void setFollowUpRecommended(boolean followUpRecommended) { this.followUpRecommended = followUpRecommended; }
        public String getEvaluationStatus() { return evaluationStatus; }
        public void setEvaluationStatus(String evaluationStatus) { this.evaluationStatus = evaluationStatus; }
        public Map<String, Object> getCriteria() { return criteria != null ? criteria : Map.of(); }
        public void setCriteria(Map<String, Object> criteria) { this.criteria = criteria != null ? criteria : Map.of(); }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    }
}
