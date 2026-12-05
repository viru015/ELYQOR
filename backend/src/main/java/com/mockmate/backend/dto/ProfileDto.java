package com.mockmate.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ProfileDto {

    public static class ProfileRequest {
        @Size(max = 255)
        private String targetRole;

        @Size(max = 50)
        private String experienceLevel;

        @Size(max = 50)
        private String difficulty;

        private java.util.List<String> skills = java.util.List.of();

        private java.util.Map<String, Object> preferences = java.util.Map.of();

        public String getTargetRole() { return targetRole; }
        public void setTargetRole(String targetRole) { this.targetRole = targetRole; }
        public String getExperienceLevel() { return experienceLevel; }
        public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }
        public String getDifficulty() { return difficulty; }
        public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
        public java.util.List<String> getSkills() { return skills; }
        public void setSkills(java.util.List<String> skills) { this.skills = skills != null ? skills : java.util.List.of(); }
        public java.util.Map<String, Object> getPreferences() { return preferences; }
        public void setPreferences(java.util.Map<String, Object> preferences) { this.preferences = preferences != null ? preferences : java.util.Map.of(); }
    }

    public static class ProfileResponse {
        private String id;
        private String userId;
        private String email;
        private String fullName;
        private String targetRole;
        private String experienceLevel;
        private String difficulty;
        private java.util.List<String> skills;
        private java.util.Map<String, Object> preferences;

        public ProfileResponse(String id, String userId, String email, String fullName,
                               String targetRole, String experienceLevel, String difficulty,
                               java.util.List<String> skills, java.util.Map<String, Object> preferences) {
            this.id = id;
            this.userId = userId;
            this.email = email;
            this.fullName = fullName;
            this.targetRole = targetRole;
            this.experienceLevel = experienceLevel;
            this.difficulty = difficulty;
            this.skills = skills;
            this.preferences = preferences;
        }

        public String getId() { return id; }
        public String getUserId() { return userId; }
        public String getEmail() { return email; }
        public String getFullName() { return fullName; }
        public String getTargetRole() { return targetRole; }
        public String getExperienceLevel() { return experienceLevel; }
        public String getDifficulty() { return difficulty; }
        public java.util.List<String> getSkills() { return skills; }
        public java.util.Map<String, Object> getPreferences() { return preferences; }
    }
}
