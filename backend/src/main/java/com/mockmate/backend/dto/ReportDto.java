package com.mockmate.backend.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class ReportDto {

    public static class QuestionReport {
        private String questionId;
        private String questionText;
        private String questionType;
        private Integer orderIndex;
        private String answerText;
        private BigDecimal score;
        private String feedback;
        private List<String> strengths;
        private List<String> weaknesses;
        private List<String> missingConcepts;
        private List<String> improvements;
        private String betterExample;
        private boolean followUp;
        private String evaluationStatus;
        private Map<String, Object> criteria;
        private String createdAt;

        public QuestionReport() {}

        public QuestionReport(String questionId, String questionText, String questionType, Integer orderIndex,
                              String answerText, BigDecimal score, String feedback, List<String> strengths,
                              List<String> weaknesses, List<String> missingConcepts, List<String> improvements,
                              String betterExample, boolean followUp, String evaluationStatus,
                              Map<String, Object> criteria, String createdAt) {
            this.questionId = questionId;
            this.questionText = questionText;
            this.questionType = questionType;
            this.orderIndex = orderIndex;
            this.answerText = answerText;
            this.score = score;
            this.feedback = feedback;
            this.strengths = strengths;
            this.weaknesses = weaknesses;
            this.missingConcepts = missingConcepts;
            this.improvements = improvements;
            this.betterExample = betterExample;
            this.followUp = followUp;
            this.evaluationStatus = evaluationStatus;
            this.criteria = criteria != null ? criteria : Map.of();
            this.createdAt = createdAt;
        }

        public String getQuestionId() { return questionId; }
        public void setQuestionId(String questionId) { this.questionId = questionId; }
        public String getQuestionText() { return questionText; }
        public void setQuestionText(String questionText) { this.questionText = questionText; }
        public String getQuestionType() { return questionType; }
        public void setQuestionType(String questionType) { this.questionType = questionType; }
        public Integer getOrderIndex() { return orderIndex; }
        public void setOrderIndex(Integer orderIndex) { this.orderIndex = orderIndex; }
        public String getAnswerText() { return answerText; }
        public void setAnswerText(String answerText) { this.answerText = answerText; }
        public BigDecimal getScore() { return score; }
        public void setScore(BigDecimal score) { this.score = score; }
        public String getFeedback() { return feedback; }
        public void setFeedback(String feedback) { this.feedback = feedback; }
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
        public boolean isFollowUp() { return followUp; }
        public void setFollowUp(boolean followUp) { this.followUp = followUp; }
        public String getEvaluationStatus() { return evaluationStatus; }
        public void setEvaluationStatus(String evaluationStatus) { this.evaluationStatus = evaluationStatus; }
        public Map<String, Object> getCriteria() { return criteria != null ? criteria : Map.of(); }
        public void setCriteria(Map<String, Object> criteria) { this.criteria = criteria != null ? criteria : Map.of(); }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    }

    public static class InterviewReport {
        private String interviewId;
        private String jobRole;
        private String experienceLevel;
        private String difficulty;
        private String interviewMode = "TEXT";
        private BigDecimal overallScore;
        private Integer totalQuestions;
        private Integer answeredQuestions;
        private String startedAt;
        private String completedAt;
        private String createdAt;
        private List<QuestionReport> questions;
        private List<String> weakAreas;
        private List<String> recommendations;
        private List<String> studyTopics;
        private List<String> improvementPlan;

        public InterviewReport() {}

        public InterviewReport(String interviewId, String jobRole, String experienceLevel, String difficulty,
                               BigDecimal overallScore, Integer totalQuestions, Integer answeredQuestions,
                               String startedAt, String completedAt, String createdAt,
                               List<QuestionReport> questions, List<String> weakAreas, List<String> recommendations) {
            this(interviewId, jobRole, experienceLevel, difficulty, "TEXT", overallScore, totalQuestions,
                    answeredQuestions, startedAt, completedAt, createdAt, questions, weakAreas, recommendations,
                    List.of(), List.of());
        }

        public InterviewReport(String interviewId, String jobRole, String experienceLevel, String difficulty,
                               String interviewMode, BigDecimal overallScore, Integer totalQuestions,
                               Integer answeredQuestions, String startedAt, String completedAt, String createdAt,
                               List<QuestionReport> questions, List<String> weakAreas, List<String> recommendations) {
            this(interviewId, jobRole, experienceLevel, difficulty, interviewMode, overallScore, totalQuestions,
                    answeredQuestions, startedAt, completedAt, createdAt, questions, weakAreas, recommendations,
                    List.of(), List.of());
        }

        public InterviewReport(String interviewId, String jobRole, String experienceLevel, String difficulty,
                               String interviewMode, BigDecimal overallScore, Integer totalQuestions,
                               Integer answeredQuestions, String startedAt, String completedAt, String createdAt,
                               List<QuestionReport> questions, List<String> weakAreas, List<String> recommendations,
                               List<String> studyTopics, List<String> improvementPlan) {
            this.interviewId = interviewId;
            this.jobRole = jobRole;
            this.experienceLevel = experienceLevel;
            this.difficulty = difficulty;
            this.interviewMode = interviewMode != null ? interviewMode : "TEXT";
            this.overallScore = overallScore;
            this.totalQuestions = totalQuestions;
            this.answeredQuestions = answeredQuestions;
            this.startedAt = startedAt;
            this.completedAt = completedAt;
            this.createdAt = createdAt;
            this.questions = questions;
            this.weakAreas = weakAreas;
            this.recommendations = recommendations;
            this.studyTopics = studyTopics != null ? studyTopics : List.of();
            this.improvementPlan = improvementPlan != null ? improvementPlan : List.of();
        }

        public String getInterviewId() { return interviewId; }
        public void setInterviewId(String interviewId) { this.interviewId = interviewId; }
        public String getJobRole() { return jobRole; }
        public void setJobRole(String jobRole) { this.jobRole = jobRole; }
        public String getExperienceLevel() { return experienceLevel; }
        public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }
        public String getDifficulty() { return difficulty; }
        public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
        public String getInterviewMode() { return interviewMode; }
        public void setInterviewMode(String interviewMode) { this.interviewMode = interviewMode; }
        public BigDecimal getOverallScore() { return overallScore; }
        public void setOverallScore(BigDecimal overallScore) { this.overallScore = overallScore; }
        public Integer getTotalQuestions() { return totalQuestions; }
        public void setTotalQuestions(Integer totalQuestions) { this.totalQuestions = totalQuestions; }
        public Integer getAnsweredQuestions() { return answeredQuestions; }
        public void setAnsweredQuestions(Integer answeredQuestions) { this.answeredQuestions = answeredQuestions; }
        public String getStartedAt() { return startedAt; }
        public void setStartedAt(String startedAt) { this.startedAt = startedAt; }
        public String getCompletedAt() { return completedAt; }
        public void setCompletedAt(String completedAt) { this.completedAt = completedAt; }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
        public List<QuestionReport> getQuestions() { return questions; }
        public void setQuestions(List<QuestionReport> questions) { this.questions = questions; }
        public List<String> getWeakAreas() { return weakAreas; }
        public void setWeakAreas(List<String> weakAreas) { this.weakAreas = weakAreas; }
        public List<String> getRecommendations() { return recommendations; }
        public void setRecommendations(List<String> recommendations) { this.recommendations = recommendations; }
        public List<String> getStudyTopics() { return studyTopics != null ? studyTopics : List.of(); }
        public void setStudyTopics(List<String> studyTopics) { this.studyTopics = studyTopics != null ? studyTopics : List.of(); }
        public List<String> getImprovementPlan() { return improvementPlan != null ? improvementPlan : List.of(); }
        public void setImprovementPlan(List<String> improvementPlan) { this.improvementPlan = improvementPlan != null ? improvementPlan : List.of(); }
    }
}
