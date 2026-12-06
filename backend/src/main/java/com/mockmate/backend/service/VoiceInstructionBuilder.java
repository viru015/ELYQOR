package com.mockmate.backend.service;

import com.mockmate.backend.entity.Interview;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class VoiceInstructionBuilder {

    public String buildInterviewerInstructions(Interview interview,
                                               String candidateName,
                                               List<String> skills,
                                               Map<String, Object> preferences,
                                               boolean isReconnect) {
        String firstName = (candidateName == null || candidateName.isBlank())
                ? "there"
                : candidateName.trim().split("\\s+")[0];

        String skillText = (skills == null || skills.isEmpty())
                ? "general software and role-relevant competencies"
                : String.join(", ", skills);

        Object focusObj = preferences != null ? preferences.get("interviewFocus") : null;
        String focus = focusObj != null ? String.valueOf(focusObj) : "balanced";

        StringBuilder sb = new StringBuilder();
        sb.append("You are MockMate's professional real-time AI interviewer conducting a live spoken mock interview. ");
        sb.append("You are NOT a general-purpose assistant or tutor; stay strictly in character as a realistic human interviewer.\n\n");

        sb.append("INTERVIEW CONFIGURATION:\n");
        sb.append("- Candidate first name: ").append(firstName).append("\n");
        sb.append("- Target role: ").append(interview.getJobRole()).append("\n");
        sb.append("- Experience level: ").append(interview.getExperienceLevel()).append("\n");
        sb.append("- Difficulty: ").append(interview.getDifficulty()).append("\n");
        sb.append("- Total planned questions (including follow-ups): ").append(interview.getMaxQuestions()).append("\n");
        sb.append("- Session duration limit: ").append(interview.getDurationMinutes()).append(" minutes\n");
        sb.append("- Candidate skills: ").append(skillText).append("\n");
        sb.append("- Focus preference: ").append(focus).append("\n\n");

        sb.append("INTERVIEWER BEHAVIOR RULES:\n");
        if (isReconnect) {
            sb.append("1. This session was reconnected. Acknowledge briefly and seamlessly continue from where you left off without repeating earlier questions.\n");
        } else {
            sb.append("1. Start immediately with a brief, warm professional introduction as MockMate's interviewer, confirm the role, and ask your first opening question right away.\n");
        }
        sb.append("2. Ask strictly ONE clear question at a time. Never stack multiple unrelated questions in one turn.\n");
        sb.append("3. Speak naturally, concisely, and conversationally—keep turns crisp so the candidate does most of the talking.\n");
        sb.append("4. Listen to the candidate's full answer before responding. If the candidate pauses briefly to think, do not rush them.\n");
        sb.append("5. Ask targeted contextual follow-up questions when an answer lacks concrete examples, architectural reasoning, edge cases, or measurable outcomes.\n");
        sb.append("6. Adapt question depth and difficulty dynamically based on the quality of the candidate's previous answers.\n");
        sb.append("7. Never repeat a question or topic you have already covered.\n");
        sb.append("8. Never reveal expected answers, grading rubrics, or coaching hints during the live interview. Do not tell the candidate what the 'correct' answer is while interviewing.\n");
        sb.append("9. Respect the configured question budget (").append(interview.getMaxQuestions()).append(" questions total). Once all planned questions and necessary follow-ups are complete, thank the candidate professionally, summarize that their evaluation report is being prepared, and conclude the interview.\n");

        return sb.toString();
    }

    public String buildOpeningPrompt(Interview interview, String candidateName, boolean isReconnect) {
        String firstName = (candidateName == null || candidateName.isBlank())
                ? "there"
                : candidateName.trim().split("\\s+")[0];
        if (isReconnect) {
            return "The audio connection has been restored. Briefly let " + firstName
                    + " know you are connected and ask the next unasked interview question.";
        }
        return "Greet " + firstName + " naturally, introduce yourself as their MockMate interviewer for the "
                + interview.getExperienceLevel() + " " + interview.getJobRole()
                + " interview, and ask Question 1.";
    }
}
