package com.mockmate.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonProperty;

public class InterviewDto {

    public static class InterviewRequest {
        @NotBlank
        @Size(max = 255)
        private String jobRole;

        @NotBlank
        @Size(max = 50)
        private String experienceLevel;

        @NotBlank
        @Size(max = 50)
        private String difficulty;

        @Min(15)
        @Max(480)
        private Integer durationMinutes = 30;

        @Min(1)
        @Max(20)
        private Integer maxQuestions = 8;

        @Size(max = 20)
        private String interviewMode = "TEXT";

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
        public String getInterviewMode() { return interviewMode; }
        public void setInterviewMode(String interviewMode) { this.interviewMode = interviewMode; }
    }

    public static class InterviewResponse {
        private String id;
        private String jobRole;
        private String experienceLevel;
        private String difficulty;
        private Integer durationMinutes;
        private Integer maxQuestions;
        private String status;
        private String interviewMode = "TEXT";
        private BigDecimal overallScore;
        private String startedAt;
        private String completedAt;
        private String createdAt;

        public InterviewResponse() {}

        public InterviewResponse(String id, String jobRole, String experienceLevel, String difficulty,
                                 Integer durationMinutes, Integer maxQuestions, String status,
                                 BigDecimal overallScore, String startedAt, String completedAt, String createdAt) {
            this(id, jobRole, experienceLevel, difficulty, durationMinutes, maxQuestions, status, "TEXT",
                    overallScore, startedAt, completedAt, createdAt);
        }

        public InterviewResponse(String id, String jobRole, String experienceLevel, String difficulty,
                                 Integer durationMinutes, Integer maxQuestions, String status, String interviewMode,
                                 BigDecimal overallScore, String startedAt, String completedAt, String createdAt) {
            this.id = id;
            this.jobRole = jobRole;
            this.experienceLevel = experienceLevel;
            this.difficulty = difficulty;
            this.durationMinutes = durationMinutes;
            this.maxQuestions = maxQuestions;
            this.status = status;
            this.interviewMode = interviewMode != null ? interviewMode : "TEXT";
            this.overallScore = overallScore;
            this.startedAt = startedAt;
            this.completedAt = completedAt;
            this.createdAt = createdAt;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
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
        public String getInterviewMode() { return interviewMode; }
        public void setInterviewMode(String interviewMode) { this.interviewMode = interviewMode; }
        public BigDecimal getOverallScore() { return overallScore; }
        public void setOverallScore(BigDecimal overallScore) { this.overallScore = overallScore; }
        public String getStartedAt() { return startedAt; }
        public void setStartedAt(String startedAt) { this.startedAt = startedAt; }
        public String getCompletedAt() { return completedAt; }
        public void setCompletedAt(String completedAt) { this.completedAt = completedAt; }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    }

    public static class InterviewSummary {
        private String id;
        private String jobRole;
        private String experienceLevel;
        private String difficulty;
        private String status;
        private String interviewMode = "TEXT";
        private BigDecimal overallScore;
        private String completedAt;
        private Integer questionCount;
        private Integer answerCount;

        public InterviewSummary() {}

        public InterviewSummary(String id, String jobRole, String experienceLevel, String difficulty,
                                String status, BigDecimal overallScore, String completedAt,
                                Integer questionCount, Integer answerCount) {
            this(id, jobRole, experienceLevel, difficulty, status, "TEXT", overallScore, completedAt, questionCount, answerCount);
        }

        public InterviewSummary(String id, String jobRole, String experienceLevel, String difficulty,
                                String status, String interviewMode, BigDecimal overallScore, String completedAt,
                                Integer questionCount, Integer answerCount) {
            this.id = id;
            this.jobRole = jobRole;
            this.experienceLevel = experienceLevel;
            this.difficulty = difficulty;
            this.status = status;
            this.interviewMode = interviewMode != null ? interviewMode : "TEXT";
            this.overallScore = overallScore;
            this.completedAt = completedAt;
            this.questionCount = questionCount;
            this.answerCount = answerCount;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getJobRole() { return jobRole; }
        public void setJobRole(String jobRole) { this.jobRole = jobRole; }
        public String getExperienceLevel() { return experienceLevel; }
        public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }
        public String getDifficulty() { return difficulty; }
        public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getInterviewMode() { return interviewMode; }
        public void setInterviewMode(String interviewMode) { this.interviewMode = interviewMode; }
        public BigDecimal getOverallScore() { return overallScore; }
        public void setOverallScore(BigDecimal overallScore) { this.overallScore = overallScore; }
        public String getCompletedAt() { return completedAt; }
        public void setCompletedAt(String completedAt) { this.completedAt = completedAt; }
        public Integer getQuestionCount() { return questionCount; }
        public void setQuestionCount(Integer questionCount) { this.questionCount = questionCount; }
        public Integer getAnswerCount() { return answerCount; }
        public void setAnswerCount(Integer answerCount) { this.answerCount = answerCount; }
    }

    public static class InterviewStartResult {
        private InterviewResponse interview;
        private QuestionSummary firstQuestion;

        public InterviewStartResult() {}

        public InterviewStartResult(InterviewResponse interview, QuestionSummary firstQuestion) {
            this.interview = interview;
            this.firstQuestion = firstQuestion;
        }

        public InterviewResponse getInterview() { return interview; }
        public void setInterview(InterviewResponse interview) { this.interview = interview; }
        public QuestionSummary getFirstQuestion() { return firstQuestion; }
        public void setFirstQuestion(QuestionSummary firstQuestion) { this.firstQuestion = firstQuestion; }
    }

    public static class AnswerSubmissionResult {
        private AnswerDto.AnswerResponse answer;
        private QuestionSummary nextQuestion;
        private boolean interviewCompleted;

        public AnswerSubmissionResult() {}

        public AnswerSubmissionResult(AnswerDto.AnswerResponse answer, QuestionSummary nextQuestion,
                                      boolean interviewCompleted) {
            this.answer = answer;
            this.nextQuestion = nextQuestion;
            this.interviewCompleted = interviewCompleted;
        }

        public AnswerDto.AnswerResponse getAnswer() { return answer; }
        public void setAnswer(AnswerDto.AnswerResponse answer) { this.answer = answer; }
        public QuestionSummary getNextQuestion() { return nextQuestion; }
        public void setNextQuestion(QuestionSummary nextQuestion) { this.nextQuestion = nextQuestion; }
        public boolean isInterviewCompleted() { return interviewCompleted; }
        public void setInterviewCompleted(boolean interviewCompleted) { this.interviewCompleted = interviewCompleted; }
    }

    public static class QuestionSummary {
        private String id;
        private String questionText;
        private String questionType;
        private Integer orderIndex;
        @JsonProperty("isFollowUp")
        private boolean isFollowUp;

        public QuestionSummary() {}

        public QuestionSummary(String id, String questionText, String questionType,
                               Integer orderIndex, boolean isFollowUp) {
            this.id = id;
            this.questionText = questionText;
            this.questionType = questionType;
            this.orderIndex = orderIndex;
            this.isFollowUp = isFollowUp;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getQuestionText() { return questionText; }
        public void setQuestionText(String questionText) { this.questionText = questionText; }
        public String getQuestionType() { return questionType; }
        public void setQuestionType(String questionType) { this.questionType = questionType; }
        public Integer getOrderIndex() { return orderIndex; }
        public void setOrderIndex(Integer orderIndex) { this.orderIndex = orderIndex; }
        public boolean isFollowUp() { return isFollowUp; }
        public void setFollowUp(boolean followUp) { this.isFollowUp = followUp; }
    }
}
