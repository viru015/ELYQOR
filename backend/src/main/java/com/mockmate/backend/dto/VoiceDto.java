package com.mockmate.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public class VoiceDto {

    public static class ProviderStatusDto {
        private String providerId;
        private String displayName;
        private boolean freeTier;
        private boolean configured;
        private boolean available;
        private String model;
        private String defaultVoice;
        private List<String> supportedVoices;
        private String statusReason;
        private boolean quotaExceeded;

        public ProviderStatusDto() {}

        public ProviderStatusDto(String providerId, String displayName, boolean freeTier, boolean configured,
                                 boolean available, String model, String defaultVoice, List<String> supportedVoices,
                                 String statusReason, boolean quotaExceeded) {
            this.providerId = providerId;
            this.displayName = displayName;
            this.freeTier = freeTier;
            this.configured = configured;
            this.available = available;
            this.model = model;
            this.defaultVoice = defaultVoice;
            this.supportedVoices = supportedVoices;
            this.statusReason = statusReason;
            this.quotaExceeded = quotaExceeded;
        }

        public String getProviderId() { return providerId; }
        public void setProviderId(String providerId) { this.providerId = providerId; }
        public String getDisplayName() { return displayName; }
        public void setDisplayName(String displayName) { this.displayName = displayName; }
        public boolean isFreeTier() { return freeTier; }
        public void setFreeTier(boolean freeTier) { this.freeTier = freeTier; }
        public boolean isConfigured() { return configured; }
        public void setConfigured(boolean configured) { this.configured = configured; }
        public boolean isAvailable() { return available; }
        public void setAvailable(boolean available) { this.available = available; }
        public String getModel() { return model; }
        public void setModel(String model) { this.model = model; }
        public String getDefaultVoice() { return defaultVoice; }
        public void setDefaultVoice(String defaultVoice) { this.defaultVoice = defaultVoice; }
        public List<String> getSupportedVoices() { return supportedVoices; }
        public void setSupportedVoices(List<String> supportedVoices) { this.supportedVoices = supportedVoices; }
        public String getStatusReason() { return statusReason; }
        public void setStatusReason(String statusReason) { this.statusReason = statusReason; }
        public boolean isQuotaExceeded() { return quotaExceeded; }
        public void setQuotaExceeded(boolean quotaExceeded) { this.quotaExceeded = quotaExceeded; }
    }

    public static class VoiceConfigResponse {
        private boolean available;
        private String activeProvider;
        private String providerDisplayName;
        private boolean freeTier;
        private boolean allowLocalFallback;
        private String model;
        private String defaultVoice;
        private List<String> supportedVoices;
        private boolean textModeAvailable = true;
        private String message;
        private Map<String, ProviderStatusDto> providers = Map.of();

        public VoiceConfigResponse() {}

        public VoiceConfigResponse(boolean available, String activeProvider, String providerDisplayName,
                                   boolean freeTier, boolean allowLocalFallback, String model, String defaultVoice,
                                   List<String> supportedVoices, String message,
                                   Map<String, ProviderStatusDto> providers) {
            this.available = available;
            this.activeProvider = activeProvider;
            this.providerDisplayName = providerDisplayName;
            this.freeTier = freeTier;
            this.allowLocalFallback = allowLocalFallback;
            this.model = model;
            this.defaultVoice = defaultVoice;
            this.supportedVoices = supportedVoices;
            this.message = message;
            this.providers = providers != null ? providers : Map.of();
        }

        public boolean isAvailable() { return available; }
        public void setAvailable(boolean available) { this.available = available; }
        public String getActiveProvider() { return activeProvider; }
        public void setActiveProvider(String activeProvider) { this.activeProvider = activeProvider; }
        public String getProviderDisplayName() { return providerDisplayName; }
        public void setProviderDisplayName(String providerDisplayName) { this.providerDisplayName = providerDisplayName; }
        public boolean isFreeTier() { return freeTier; }
        public void setFreeTier(boolean freeTier) { this.freeTier = freeTier; }
        public boolean isAllowLocalFallback() { return allowLocalFallback; }
        public void setAllowLocalFallback(boolean allowLocalFallback) { this.allowLocalFallback = allowLocalFallback; }
        public String getModel() { return model; }
        public void setModel(String model) { this.model = model; }
        public String getDefaultVoice() { return defaultVoice; }
        public void setDefaultVoice(String defaultVoice) { this.defaultVoice = defaultVoice; }
        public List<String> getSupportedVoices() { return supportedVoices; }
        public void setSupportedVoices(List<String> supportedVoices) { this.supportedVoices = supportedVoices; }
        public boolean isTextModeAvailable() { return textModeAvailable; }
        public void setTextModeAvailable(boolean textModeAvailable) { this.textModeAvailable = textModeAvailable; }
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        public Map<String, ProviderStatusDto> getProviders() { return providers; }
        public void setProviders(Map<String, ProviderStatusDto> providers) { this.providers = providers; }
    }

    public static class CreateVoiceSessionRequest {
        @Size(max = 50)
        private String provider;

        @Size(max = 50)
        private String voice;

        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getVoice() { return voice; }
        public void setVoice(String voice) { this.voice = voice; }
    }

    public static class VoiceSessionResponse {
        private String sessionId;
        private String interviewId;
        private String provider;
        private String providerDisplayName;
        private boolean freeTier;
        private boolean fallbackActivated;
        private String model;
        private String voice;
        private String status;
        private String wsPath;
        private Integer remainingSeconds;
        private Integer maxQuestions;
        private String openingPrompt;

        public VoiceSessionResponse() {}

        public VoiceSessionResponse(String sessionId, String interviewId, String provider, String providerDisplayName,
                                    boolean freeTier, boolean fallbackActivated, String model, String voice,
                                    String status, String wsPath, Integer remainingSeconds,
                                    Integer maxQuestions, String openingPrompt) {
            this.sessionId = sessionId;
            this.interviewId = interviewId;
            this.provider = provider;
            this.providerDisplayName = providerDisplayName;
            this.freeTier = freeTier;
            this.fallbackActivated = fallbackActivated;
            this.model = model;
            this.voice = voice;
            this.status = status;
            this.wsPath = wsPath;
            this.remainingSeconds = remainingSeconds;
            this.maxQuestions = maxQuestions;
            this.openingPrompt = openingPrompt;
        }

        public String getSessionId() { return sessionId; }
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }
        public String getInterviewId() { return interviewId; }
        public void setInterviewId(String interviewId) { this.interviewId = interviewId; }
        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getProviderDisplayName() { return providerDisplayName; }
        public void setProviderDisplayName(String providerDisplayName) { this.providerDisplayName = providerDisplayName; }
        public boolean isFreeTier() { return freeTier; }
        public void setFreeTier(boolean freeTier) { this.freeTier = freeTier; }
        public boolean isFallbackActivated() { return fallbackActivated; }
        public void setFallbackActivated(boolean fallbackActivated) { this.fallbackActivated = fallbackActivated; }
        public String getModel() { return model; }
        public void setModel(String model) { this.model = model; }
        public String getVoice() { return voice; }
        public void setVoice(String voice) { this.voice = voice; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getWsPath() { return wsPath; }
        public void setWsPath(String wsPath) { this.wsPath = wsPath; }
        public Integer getRemainingSeconds() { return remainingSeconds; }
        public void setRemainingSeconds(Integer remainingSeconds) { this.remainingSeconds = remainingSeconds; }
        public Integer getMaxQuestions() { return maxQuestions; }
        public void setMaxQuestions(Integer maxQuestions) { this.maxQuestions = maxQuestions; }
        public String getOpeningPrompt() { return openingPrompt; }
        public void setOpeningPrompt(String openingPrompt) { this.openingPrompt = openingPrompt; }
    }

    public static class TranscriptItemInput {
        @NotBlank
        @Size(max = 20)
        private String speaker;

        @NotBlank
        @Size(max = 15000)
        private String transcriptText;

        @Size(max = 255)
        private String realtimeItemId;

        @NotNull
        @Min(0)
        private Integer sequenceIndex;

        @JsonProperty("final")
        @JsonAlias("isFinal")
        private boolean isFinal = true;
        private String spokenAt;

        public String getSpeaker() { return speaker; }
        public void setSpeaker(String speaker) { this.speaker = speaker; }
        public String getTranscriptText() { return transcriptText; }
        public void setTranscriptText(String transcriptText) { this.transcriptText = transcriptText; }
        public String getRealtimeItemId() { return realtimeItemId; }
        public void setRealtimeItemId(String realtimeItemId) { this.realtimeItemId = realtimeItemId; }
        public Integer getSequenceIndex() { return sequenceIndex; }
        public void setSequenceIndex(Integer sequenceIndex) { this.sequenceIndex = sequenceIndex; }

        @JsonProperty("final")
        public boolean isFinal() { return isFinal; }

        @JsonProperty("final")
        @JsonAlias("isFinal")
        public void setFinal(boolean isFinal) { this.isFinal = isFinal; }

        public String getSpokenAt() { return spokenAt; }
        public void setSpokenAt(String spokenAt) { this.spokenAt = spokenAt; }
    }

    public static class TranscriptBatchRequest {
        @NotNull
        @Valid
        private List<TranscriptItemInput> entries = List.of();

        public List<TranscriptItemInput> getEntries() { return entries; }
        public void setEntries(List<TranscriptItemInput> entries) { this.entries = entries != null ? entries : List.of(); }
    }

    public static class VoiceTranscriptEntryDto {
        private String id;
        private String speaker;
        private String transcriptText;
        private String realtimeItemId;
        private Integer sequenceIndex;
        private boolean isFinal;
        private String spokenAt;
        private String questionId;

        public VoiceTranscriptEntryDto() {}

        public VoiceTranscriptEntryDto(String id, String speaker, String transcriptText, String realtimeItemId,
                                       Integer sequenceIndex, boolean isFinal, String spokenAt, String questionId) {
            this.id = id;
            this.speaker = speaker;
            this.transcriptText = transcriptText;
            this.realtimeItemId = realtimeItemId;
            this.sequenceIndex = sequenceIndex;
            this.isFinal = isFinal;
            this.spokenAt = spokenAt;
            this.questionId = questionId;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getSpeaker() { return speaker; }
        public void setSpeaker(String speaker) { this.speaker = speaker; }
        public String getTranscriptText() { return transcriptText; }
        public void setTranscriptText(String transcriptText) { this.transcriptText = transcriptText; }
        public String getRealtimeItemId() { return realtimeItemId; }
        public void setRealtimeItemId(String realtimeItemId) { this.realtimeItemId = realtimeItemId; }
        public Integer getSequenceIndex() { return sequenceIndex; }
        public void setSequenceIndex(Integer sequenceIndex) { this.sequenceIndex = sequenceIndex; }
        public boolean isFinal() { return isFinal; }
        public void setFinal(boolean isFinal) { this.isFinal = isFinal; }
        public String getSpokenAt() { return spokenAt; }
        public void setSpokenAt(String spokenAt) { this.spokenAt = spokenAt; }
        public String getQuestionId() { return questionId; }
        public void setQuestionId(String questionId) { this.questionId = questionId; }
    }

    public static class HeartbeatResponse {
        private String sessionId;
        private String status;
        private Integer remainingSeconds;
        private boolean shouldEnd;

        public HeartbeatResponse() {}

        public HeartbeatResponse(String sessionId, String status, Integer remainingSeconds, boolean shouldEnd) {
            this.sessionId = sessionId;
            this.status = status;
            this.remainingSeconds = remainingSeconds;
            this.shouldEnd = shouldEnd;
        }

        public String getSessionId() { return sessionId; }
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public Integer getRemainingSeconds() { return remainingSeconds; }
        public void setRemainingSeconds(Integer remainingSeconds) { this.remainingSeconds = remainingSeconds; }
        public boolean isShouldEnd() { return shouldEnd; }
        public void setShouldEnd(boolean shouldEnd) { this.shouldEnd = shouldEnd; }
    }

    public static class CompleteVoiceSessionRequest {
        @Valid
        private List<TranscriptItemInput> entries = List.of();
        private String endReason;

        public List<TranscriptItemInput> getEntries() { return entries; }
        public void setEntries(List<TranscriptItemInput> entries) { this.entries = entries != null ? entries : List.of(); }
        public String getEndReason() { return endReason; }
        public void setEndReason(String endReason) { this.endReason = endReason; }
    }

    public static class VoiceCompleteResponse {
        private InterviewDto.InterviewResponse interview;
        private ReportDto.InterviewReport report;

        public VoiceCompleteResponse() {}

        public VoiceCompleteResponse(InterviewDto.InterviewResponse interview, ReportDto.InterviewReport report) {
            this.interview = interview;
            this.report = report;
        }

        public InterviewDto.InterviewResponse getInterview() { return interview; }
        public void setInterview(InterviewDto.InterviewResponse interview) { this.interview = interview; }
        public ReportDto.InterviewReport getReport() { return report; }
        public void setReport(ReportDto.InterviewReport report) { this.report = report; }
    }
}
