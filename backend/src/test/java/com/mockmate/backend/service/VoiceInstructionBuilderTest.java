package com.mockmate.backend.service;

import com.mockmate.backend.entity.Interview;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class VoiceInstructionBuilderTest {

    private final VoiceInstructionBuilder builder = new VoiceInstructionBuilder();

    @Test
    void buildsStructuredInterviewerInstructionsWithoutAssistantFiller() {
        Interview interview = new Interview();
        interview.setJobRole("Backend Engineer");
        interview.setExperienceLevel("Senior");
        interview.setDifficulty("Hard");
        interview.setDurationMinutes(30);
        interview.setMaxQuestions(6);

        String instructions = builder.buildInterviewerInstructions(
                interview,
                "Alex Morgan",
                List.of("Java", "PostgreSQL"),
                Map.of("interviewFocus", "architecture"),
                false);

        assertThat(instructions).contains("Backend Engineer");
        assertThat(instructions).contains("Senior");
        assertThat(instructions).contains("Hard");
        assertThat(instructions).contains("6 questions");
        assertThat(instructions).contains("30 minutes");
        assertThat(instructions).contains("Java, PostgreSQL");
        assertThat(instructions).contains("ONE clear question at a time");
        assertThat(instructions).contains("Never reveal expected answers");
        assertThat(instructions).contains("Alex");
    }

    @Test
    void buildsReconnectAwareInstructions() {
        Interview interview = new Interview();
        interview.setJobRole("Frontend Developer");
        interview.setExperienceLevel("Mid");
        interview.setDifficulty("Medium");
        interview.setDurationMinutes(30);
        interview.setMaxQuestions(8);

        String instructions = builder.buildInterviewerInstructions(interview, "Sam", List.of(), Map.of(), true);
        assertThat(instructions).contains("reconnected");
        assertThat(instructions).contains("without repeating earlier questions");
    }
}
