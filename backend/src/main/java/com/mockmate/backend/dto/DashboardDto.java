package com.mockmate.backend.dto;

import java.math.BigDecimal;
import java.util.List;

public class DashboardDto {

    public static class DashboardResponse {
        private Integer totalInterviews;
        private BigDecimal averageScore;
        private List<InterviewSummaryDto> recentInterviews;
        private ProgressPoint[] progressOverTime;
        private List<String> weakSkillAreas;
        private List<String> recommendedImprovements;

        public DashboardResponse() {}

        public DashboardResponse(Integer totalInterviews, BigDecimal averageScore,
                               List<InterviewSummaryDto> recentInterviews, ProgressPoint[] progressOverTime,
                               List<String> weakSkillAreas, List<String> recommendedImprovements) {
            this.totalInterviews = totalInterviews;
            this.averageScore = averageScore;
            this.recentInterviews = recentInterviews;
            this.progressOverTime = progressOverTime;
            this.weakSkillAreas = weakSkillAreas;
            this.recommendedImprovements = recommendedImprovements;
        }

        public Integer getTotalInterviews() { return totalInterviews; }
        public void setTotalInterviews(Integer totalInterviews) { this.totalInterviews = totalInterviews; }
        public BigDecimal getAverageScore() { return averageScore; }
        public void setAverageScore(BigDecimal averageScore) { this.averageScore = averageScore; }
        public List<InterviewSummaryDto> getRecentInterviews() { return recentInterviews; }
        public void setRecentInterviews(List<InterviewSummaryDto> recentInterviews) { this.recentInterviews = recentInterviews; }
        public ProgressPoint[] getProgressOverTime() { return progressOverTime; }
        public void setProgressOverTime(ProgressPoint[] progressOverTime) { this.progressOverTime = progressOverTime; }
        public List<String> getWeakSkillAreas() { return weakSkillAreas; }
        public void setWeakSkillAreas(List<String> weakSkillAreas) { this.weakSkillAreas = weakSkillAreas; }
        public List<String> getRecommendedImprovements() { return recommendedImprovements; }
        public void setRecommendedImprovements(List<String> recommendedImprovements) { this.recommendedImprovements = recommendedImprovements; }

        public static class InterviewSummaryDto {
            private String id;
            private String jobRole;
            private String experienceLevel;
            private BigDecimal overallScore;
            private String completedAt;

            public InterviewSummaryDto() {}

            public InterviewSummaryDto(String id, String jobRole, String experienceLevel,
                                       BigDecimal overallScore, String completedAt) {
                this.id = id;
                this.jobRole = jobRole;
                this.experienceLevel = experienceLevel;
                this.overallScore = overallScore;
                this.completedAt = completedAt;
            }

            public String getId() { return id; }
            public void setId(String id) { this.id = id; }
            public String getJobRole() { return jobRole; }
            public void setJobRole(String jobRole) { this.jobRole = jobRole; }
            public String getExperienceLevel() { return experienceLevel; }
            public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }
            public BigDecimal getOverallScore() { return overallScore; }
            public void setOverallScore(BigDecimal overallScore) { this.overallScore = overallScore; }
            public String getCompletedAt() { return completedAt; }
            public void setCompletedAt(String completedAt) { this.completedAt = completedAt; }
        }

        public static class ProgressPoint {
            private String period;
            private BigDecimal averageScore;
            private Integer interviewCount;

            public ProgressPoint() {}

            public ProgressPoint(String period, BigDecimal averageScore, Integer interviewCount) {
                this.period = period;
                this.averageScore = averageScore;
                this.interviewCount = interviewCount;
            }

            public String getPeriod() { return period; }
            public void setPeriod(String period) { this.period = period; }
            public BigDecimal getAverageScore() { return averageScore; }
            public void setAverageScore(BigDecimal averageScore) { this.averageScore = averageScore; }
            public Integer getInterviewCount() { return interviewCount; }
            public void setInterviewCount(Integer interviewCount) { this.interviewCount = interviewCount; }
        }
    }
}
