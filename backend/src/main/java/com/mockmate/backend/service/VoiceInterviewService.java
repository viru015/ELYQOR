package com.mockmate.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.dto.ReportDto;
import com.mockmate.backend.dto.VoiceDto;
import com.mockmate.backend.entity.*;
import com.mockmate.backend.exception.AccessDeniedBusinessException;
import com.mockmate.backend.exception.BusinessException;
import com.mockmate.backend.exception.ResourceNotFoundException;
import com.mockmate.backend.repository.*;
import com.mockmate.backend.service.voice.VoiceProvider;
import com.mockmate.backend.service.voice.VoiceProviderRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class VoiceInterviewService {

    private static final Logger log = LoggerFactory.getLogger(VoiceInterviewService.class);

    private final InterviewRepository interviewRepository;
    private final VoiceSessionRepository voiceSessionRepository;
    private final VoiceTranscriptEntryRepository transcriptRepository;
    private final QuestionRepository questionRepository;
    private final AnswerRepository answerRepository;
    private final UserRepository userRepository;
    private final VoiceProviderRegistry providerRegistry;
    private final VoiceInstructionBuilder instructionBuilder;
    private final AiClient aiClient;
    private final ScoringService scoringService;
    private final ReportService reportService;
    private final ObjectMapper objectMapper;

    public VoiceInterviewService(
            InterviewRepository interviewRepository,
            VoiceSessionRepository voiceSessionRepository,
            VoiceTranscriptEntryRepository transcriptRepository,
            QuestionRepository questionRepository,
            AnswerRepository answerRepository,
            UserRepository userRepository,
            VoiceProviderRegistry providerRegistry,
            VoiceInstructionBuilder instructionBuilder,
            AiClient aiClient,
            ScoringService scoringService,
            ReportService reportService,
            ObjectMapper objectMapper) {
        this.interviewRepository = interviewRepository;
        this.voiceSessionRepository = voiceSessionRepository;
        this.transcriptRepository = transcriptRepository;
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
        this.userRepository = userRepository;
        this.providerRegistry = providerRegistry;
        this.instructionBuilder = instructionBuilder;
        this.aiClient = aiClient;
        this.scoringService = scoringService;
        this.reportService = reportService;
        this.objectMapper = objectMapper;
    }

    public VoiceDto.VoiceConfigResponse getConfig() {
        Map<String, VoiceProvider.ProviderAvailability> rawProviders = providerRegistry.inspectAllProviders();
        Map<String, VoiceDto.ProviderStatusDto> providerDtos = new LinkedHashMap<>();
        for (Map.Entry<String, VoiceProvider.ProviderAvailability> e : rawProviders.entrySet()) {
            VoiceProvider.ProviderAvailability av = e.getValue();
            providerDtos.put(e.getKey(), new VoiceDto.ProviderStatusDto(
                    av.providerId(), av.displayName(), av.freeTier(), av.configured(), av.available(),
                    av.activeModel(), av.defaultVoice(), av.supportedVoices(), av.statusReason(), av.quotaExceeded()
            ));
        }

        try {
            VoiceProviderRegistry.ResolvedVoiceProvider resolved = providerRegistry.resolveProvider(null);
            VoiceProvider.ProviderAvailability av = resolved.availability();
            String msg = resolved.fallbackActivated()
                    ? "Primary provider unavailable; self-hosted local voice stack is active."
                    : av.statusReason();
            return new VoiceDto.VoiceConfigResponse(
                    true, av.providerId(), av.displayName(), av.freeTier(),
                    providerRegistry.isAllowLocalFallback(), av.activeModel(),
                    av.defaultVoice(), av.supportedVoices(), msg, providerDtos);
        } catch (Exception ex) {
            String configuredId = providerRegistry.getConfiguredProviderId();
            VoiceDto.ProviderStatusDto primaryDto = providerDtos.get(configuredId);
            return new VoiceDto.VoiceConfigResponse(
                    false,
                    configuredId,
                    primaryDto != null ? primaryDto.getDisplayName() : configuredId,
                    true,
                    providerRegistry.isAllowLocalFallback(),
                    primaryDto != null ? primaryDto.getModel() : "",
                    primaryDto != null ? primaryDto.getDefaultVoice() : "",
                    primaryDto != null ? primaryDto.getSupportedVoices() : List.of(),
                    ex.getMessage(),
                    providerDtos);
        }
    }

    @Transactional
    public VoiceDto.VoiceSessionResponse createOrResumeSession(
            UUID interviewId, UUID userId, String requestedProvider, String requestedVoice) {
        Interview interview = loadOwnedInterview(interviewId, userId);

        if (interview.getInterviewModeEnum() != Interview.Mode.VOICE) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "This interview is configured for text mode, not voice mode",
                    "INTERVIEW_NOT_VOICE_MODE");
        }
        if (interview.getStatusEnum() == Interview.Status.COMPLETED
                || interview.getStatusEnum() == Interview.Status.ABANDONED) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Interview is already " + interview.getStatus(),
                    "INTERVIEW_ALREADY_ENDED");
        }

        int durationLimitSeconds = interview.getDurationMinutes() * 60;
        int remainingSeconds = computeRemainingSeconds(interview, durationLimitSeconds);
        if (remainingSeconds <= 0) {
            expireActiveSessions(interview.getId());
            finalizeInterviewWithoutNewTurns(interview);
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Interview duration has expired",
                    "VOICE_DURATION_EXPIRED");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        VoiceProviderRegistry.ResolvedVoiceProvider resolved = providerRegistry.resolveProvider(requestedProvider);
        VoiceProvider.ProviderAvailability av = resolved.availability();

        Optional<VoiceSession> existingOpt = voiceSessionRepository
                .findFirstByInterviewIdAndStatusInOrderByCreatedAtDesc(
                        interviewId, List.of(VoiceSession.Status.CREATED.name(), VoiceSession.Status.ACTIVE.name()));
        boolean isReconnect = existingOpt.isPresent();

        String openingPrompt = instructionBuilder.buildOpeningPrompt(interview, user.getFullName(), isReconnect);
        String effectiveVoice = (requestedVoice != null && !requestedVoice.isBlank()
                && av.supportedVoices().contains(requestedVoice.trim()))
                ? requestedVoice.trim()
                : av.defaultVoice();

        Instant now = Instant.now();
        VoiceSession session = existingOpt.orElseGet(() -> {
            VoiceSession vs = new VoiceSession();
            vs.setInterview(interview);
            vs.setUser(user);
            vs.setDurationLimitSeconds(durationLimitSeconds);
            vs.setStartedAt(now);
            return vs;
        });

        session.setProvider(av.providerId());
        session.setModel(av.activeModel());
        session.setVoice(effectiveVoice);
        session.setStatus(VoiceSession.Status.ACTIVE);
        if (session.getStartedAt() == null) {
            session.setStartedAt(now);
        }
        session = voiceSessionRepository.save(session);

        if (interview.getStatusEnum() == Interview.Status.CREATED) {
            interview.setStatus(Interview.Status.ACTIVE);
            interview.setStartedAt(now);
        }
        interview.setVoiceProvider(av.providerId());
        interview.setVoiceModel(av.activeModel());
        interviewRepository.save(interview);

        log.info("Authorized voice session {} for interview {} (provider={}, model={}, voice={})",
                session.getId(), interviewId, av.providerId(), av.activeModel(), effectiveVoice);

        return new VoiceDto.VoiceSessionResponse(
                session.getId().toString(),
                interview.getId().toString(),
                av.providerId(),
                av.displayName(),
                av.freeTier(),
                resolved.fallbackActivated(),
                av.activeModel(),
                effectiveVoice,
                session.getStatus(),
                "/ws/voice/" + interview.getId() + "/" + session.getId(),
                remainingSeconds,
                interview.getMaxQuestions(),
                openingPrompt
        );
    }

    @Transactional(readOnly = true)
    public BridgeSessionContext loadAuthorizedBridgeContext(UUID interviewId, UUID sessionId, UUID userId) {
        Interview interview = loadOwnedInterview(interviewId, userId);
        VoiceSession session = voiceSessionRepository.findByIdAndInterviewId(sessionId, interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("VoiceSession", "id", sessionId));
        if (!session.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this voice session");
        }
        if (interview.getStatusEnum() == Interview.Status.COMPLETED) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Interview already completed", "INTERVIEW_ALREADY_ENDED");
        }
        int remaining = computeRemainingSeconds(interview, session.getDurationLimitSeconds());
        if (remaining <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Interview duration expired", "VOICE_DURATION_EXPIRED");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        Profile profile = user.getProfile();
        List<String> skills = profile != null ? parseStringList(profile.getSkillsJson()) : List.of();
        Map<String, Object> preferences = profile != null ? parseMap(profile.getPreferencesJson()) : Map.of();

        List<VoiceTranscriptEntry> existingEntries = transcriptRepository.findByInterviewIdOrderBySequenceIndexAsc(interviewId);
        boolean isReconnect = !existingEntries.isEmpty();
        int nextSeq = existingEntries.isEmpty() ? 0 : existingEntries.get(existingEntries.size() - 1).getSequenceIndex() + 1;

        String instructions = instructionBuilder.buildInterviewerInstructions(
                interview, user.getFullName(), skills, preferences, isReconnect);
        String openingPrompt = instructionBuilder.buildOpeningPrompt(interview, user.getFullName(), isReconnect);

        VoiceProvider provider = providerRegistry.getProviderById(session.getProvider());
        if (provider == null) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Unknown voice provider " + session.getProvider(), "INVALID_PROVIDER");
        }

        return new BridgeSessionContext(interview, session, provider, instructions, openingPrompt, remaining, nextSeq);
    }

    @Transactional
    public void persistBridgeTranscriptTurn(UUID interviewId, UUID sessionId, String speaker,
                                            String text, String itemId, int sequenceIndex, boolean isFinal) {
        if (text == null || text.isBlank()) return;
        Interview interview = interviewRepository.findById(interviewId).orElse(null);
        VoiceSession session = voiceSessionRepository.findByIdAndInterviewId(sessionId, interviewId).orElse(null);
        if (interview == null || session == null) return;

        VoiceTranscriptEntry entry = transcriptRepository
                .findByVoiceSessionIdAndSequenceIndex(sessionId, sequenceIndex)
                .orElseGet(VoiceTranscriptEntry::new);
        entry.setInterview(interview);
        entry.setVoiceSession(session);
        entry.setSpeaker(speaker);
        entry.setTranscriptText(text.trim());
        entry.setRealtimeItemId(itemId);
        entry.setSequenceIndex(sequenceIndex);
        entry.setFinal(isFinal);
        if (entry.getSpokenAt() == null) entry.setSpokenAt(Instant.now());
        transcriptRepository.save(entry);
    }

    @Transactional
    public List<VoiceDto.VoiceTranscriptEntryDto> saveTranscriptEntries(
            UUID interviewId, UUID sessionId, UUID userId, VoiceDto.TranscriptBatchRequest request) {
        Interview interview = loadOwnedInterview(interviewId, userId);
        VoiceSession session = voiceSessionRepository.findByIdAndInterviewId(sessionId, interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("VoiceSession", "id", sessionId));

        if (!session.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this voice session");
        }
        if (interview.getStatusEnum() == Interview.Status.COMPLETED) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Interview is already completed", "INTERVIEW_ALREADY_ENDED");
        }

        upsertEntries(interview, session, request.getEntries());
        return transcriptRepository.findByInterviewIdOrderBySequenceIndexAsc(interviewId).stream()
                .map(this::mapEntry)
                .collect(Collectors.toList());
    }

    @Transactional
    public VoiceDto.HeartbeatResponse heartbeat(UUID interviewId, UUID sessionId, UUID userId) {
        Interview interview = loadOwnedInterview(interviewId, userId);
        VoiceSession session = voiceSessionRepository.findByIdAndInterviewId(sessionId, interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("VoiceSession", "id", sessionId));

        int remaining = computeRemainingSeconds(interview, session.getDurationLimitSeconds());
        boolean shouldEnd = remaining <= 0 || interview.getStatusEnum() == Interview.Status.COMPLETED;
        if (remaining <= 0 && session.getStatusEnum() == VoiceSession.Status.ACTIVE) {
            session.setStatus(VoiceSession.Status.EXPIRED);
            session.setEndedAt(Instant.now());
            voiceSessionRepository.save(session);
        }
        return new VoiceDto.HeartbeatResponse(session.getId().toString(), session.getStatus(), remaining, shouldEnd);
    }

    @Transactional(readOnly = true)
    public List<VoiceDto.VoiceTranscriptEntryDto> getTranscript(UUID interviewId, UUID userId) {
        loadOwnedInterview(interviewId, userId);
        return transcriptRepository.findByInterviewIdOrderBySequenceIndexAsc(interviewId).stream()
                .map(this::mapEntry)
                .collect(Collectors.toList());
    }

    @Transactional
    public VoiceDto.VoiceCompleteResponse completeVoiceSession(
            UUID interviewId, UUID sessionId, UUID userId, VoiceDto.CompleteVoiceSessionRequest request) {
        Interview interview = loadOwnedInterview(interviewId, userId);
        VoiceSession session = voiceSessionRepository.findByIdAndInterviewId(sessionId, interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("VoiceSession", "id", sessionId));

        if (request != null && request.getEntries() != null && !request.getEntries().isEmpty()
                && interview.getStatusEnum() != Interview.Status.COMPLETED) {
            upsertEntries(interview, session, request.getEntries());
        }

        if (session.getStatusEnum() == VoiceSession.Status.CREATED
                || session.getStatusEnum() == VoiceSession.Status.ACTIVE) {
            session.setStatus(VoiceSession.Status.ENDED);
            session.setEndedAt(Instant.now());
            voiceSessionRepository.save(session);
        }

        if (interview.getStatusEnum() != Interview.Status.COMPLETED) {
            List<VoiceTranscriptEntry> entries =
                    transcriptRepository.findByInterviewIdOrderBySequenceIndexAsc(interviewId);
            materializeQuestionsAndEvaluate(interview, entries);

            List<Question> questions = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interviewId);
            List<BigDecimal> scores = questions.stream()
                    .map(q -> answerRepository.findByQuestionId(q.getId()).map(Answer::getAiScore).orElse(null))
                    .filter(Objects::nonNull)
                    .collect(Collectors.toList());
            BigDecimal overall = scoringService.computeInterviewScore(scores);

            interview.setOverallScore(overall);
            interview.setStatus(Interview.Status.COMPLETED);
            interview.setCompletedAt(Instant.now());
            interview = interviewRepository.save(interview);
            log.info("Voice interview completed: {} provider={} overallScore={}",
                    interviewId, session.getProvider(), overall);
        }

        ReportDto.InterviewReport report = reportService.getReport(interviewId, userId);
        return new VoiceDto.VoiceCompleteResponse(mapInterviewResponse(interview), report);
    }

    public record BridgeSessionContext(
            Interview interview,
            VoiceSession session,
            VoiceProvider provider,
            String instructions,
            String openingPrompt,
            int remainingSeconds,
            int nextSequenceIndex
    ) {}

    /* ---------------------------------------------------------------- private */

    private Interview loadOwnedInterview(UUID interviewId, UUID userId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview", "id", interviewId));
        if (!interview.getUser().getId().equals(userId)) {
            throw new AccessDeniedBusinessException("You do not own this interview");
        }
        return interview;
    }

    private int computeRemainingSeconds(Interview interview, int durationLimitSeconds) {
        if (interview.getStartedAt() == null) {
            return durationLimitSeconds;
        }
        long elapsed = Duration.between(interview.getStartedAt(), Instant.now()).getSeconds();
        return (int) Math.max(0, durationLimitSeconds - elapsed);
    }

    private void expireActiveSessions(UUID interviewId) {
        voiceSessionRepository.findFirstByInterviewIdAndStatusInOrderByCreatedAtDesc(
                        interviewId, List.of(VoiceSession.Status.CREATED.name(), VoiceSession.Status.ACTIVE.name()))
                .ifPresent(s -> {
                    s.setStatus(VoiceSession.Status.EXPIRED);
                    s.setEndedAt(Instant.now());
                    voiceSessionRepository.save(s);
                });
    }

    private void finalizeInterviewWithoutNewTurns(Interview interview) {
        if (interview.getStatusEnum() == Interview.Status.COMPLETED) {
            return;
        }
        List<VoiceTranscriptEntry> entries =
                transcriptRepository.findByInterviewIdOrderBySequenceIndexAsc(interview.getId());
        materializeQuestionsAndEvaluate(interview, entries);
        List<Question> questions = questionRepository.findByInterviewIdOrderByOrderIndexAsc(interview.getId());
        List<BigDecimal> scores = questions.stream()
                .map(q -> answerRepository.findByQuestionId(q.getId()).map(Answer::getAiScore).orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toList());
        interview.setOverallScore(scoringService.computeInterviewScore(scores));
        interview.setStatus(Interview.Status.COMPLETED);
        interview.setCompletedAt(Instant.now());
        interviewRepository.save(interview);
    }

    private void upsertEntries(Interview interview, VoiceSession session, List<VoiceDto.TranscriptItemInput> inputs) {
        for (VoiceDto.TranscriptItemInput item : inputs) {
            if (item.getTranscriptText() == null || item.getTranscriptText().isBlank()) {
                continue;
            }
            String speaker = item.getSpeaker() == null ? "CANDIDATE" : item.getSpeaker().trim().toUpperCase();
            if (!"AI".equals(speaker) && !"CANDIDATE".equals(speaker) && !"SYSTEM".equals(speaker)) {
                throw new IllegalArgumentException("Invalid speaker: " + speaker);
            }

            VoiceTranscriptEntry entry = transcriptRepository
                    .findByVoiceSessionIdAndSequenceIndex(session.getId(), item.getSequenceIndex())
                    .orElseGet(VoiceTranscriptEntry::new);

            entry.setInterview(interview);
            entry.setVoiceSession(session);
            entry.setSpeaker(speaker);
            entry.setTranscriptText(item.getTranscriptText().trim());
            entry.setRealtimeItemId(item.getRealtimeItemId());
            entry.setSequenceIndex(item.getSequenceIndex());
            entry.setFinal(item.isFinal());
            if (item.getSpokenAt() != null && !item.getSpokenAt().isBlank()) {
                try {
                    entry.setSpokenAt(Instant.parse(item.getSpokenAt()));
                } catch (Exception ignored) {
                    entry.setSpokenAt(Instant.now());
                }
            } else if (entry.getSpokenAt() == null) {
                entry.setSpokenAt(Instant.now());
            }
            transcriptRepository.save(entry);
        }
    }

    private void materializeQuestionsAndEvaluate(Interview interview, List<VoiceTranscriptEntry> entries) {
        if (questionRepository.countByInterviewId(interview.getId()) > 0 || entries.isEmpty()) {
            return;
        }

        List<TurnPair> pairs = groupIntoQuestionAnswerPairs(entries, interview.getMaxQuestions());
        int order = 1;
        for (TurnPair pair : pairs) {
            Question q = new Question();
            q.setInterview(interview);
            q.setQuestionText(pair.questionText);
            q.setType(order == 1 ? "opening" : (pair.looksLikeFollowUp ? "follow_up" : "technical"));
            q.setOrderIndex(order++);
            q.setExpectedFocusJson("[]");
            q.setAiMetadataJson("{\"mode\":\"VOICE\",\"provider\":\""
                    + (interview.getVoiceProvider() != null ? interview.getVoiceProvider() : "voice") + "\"}");
            q = questionRepository.save(q);

            for (VoiceTranscriptEntry linked : pair.entries) {
                linked.setQuestion(q);
                transcriptRepository.save(linked);
            }

            if (pair.answerText != null && !pair.answerText.isBlank()) {
                Answer answer = new Answer();
                answer.setQuestion(q);
                answer.setInterview(interview);
                answer.setAnswerText(pair.answerText);
                answer.setCreatedAt(Instant.now());

                try {
                    Map<String, Object> evaluation = aiClient.evaluateAnswer(
                            q.getQuestionText(),
                            pair.answerText,
                            "[]",
                            interview.getJobRole(),
                            interview.getExperienceLevel());
                    answer.setAiScore(normalizeScore(evaluation));
                    answer.setAiFeedback((String) evaluation.getOrDefault("feedback", ""));
                    answer.setStrengthsJson(toJsonString(parseListFromObject(evaluation.getOrDefault("strengths", List.of()))));
                    answer.setWeaknessesJson(toJsonString(parseListFromObject(evaluation.getOrDefault("weaknesses", List.of()))));
                    answer.setMissingConceptsJson(toJsonString(parseListFromObject(evaluation.getOrDefault("missing_concepts", List.of()))));
                    answer.setImprovementsJson(toJsonString(parseListFromObject(evaluation.getOrDefault("suggested_improvements", List.of()))));
                    answer.setBetterExample((String) evaluation.getOrDefault("better_explanation", ""));
                    answer.setFollowUpRecommended(Boolean.TRUE.equals(evaluation.getOrDefault("follow_up_recommended", false)));
                    answer.setEvaluationStatus(Answer.EvaluationStatus.COMPLETED);
                } catch (Exception e) {
                    log.warn("Voice answer evaluation failed for question {}: {}", q.getId(), e.getMessage());
                    answer.setEvaluationStatus(Answer.EvaluationStatus.FAILED);
                    answer.setEvaluationError(e.getMessage());
                }
                answerRepository.save(answer);
            }
        }
    }

    private List<TurnPair> groupIntoQuestionAnswerPairs(List<VoiceTranscriptEntry> entries, int maxQuestions) {
        List<TurnPair> result = new ArrayList<>();
        StringBuilder currentAi = new StringBuilder();
        StringBuilder currentCandidate = new StringBuilder();
        List<VoiceTranscriptEntry> currentEntries = new ArrayList<>();

        for (VoiceTranscriptEntry entry : entries) {
            if ("SYSTEM".equals(entry.getSpeaker())) {
                continue;
            }
            if ("AI".equals(entry.getSpeaker())) {
                if (currentCandidate.length() > 0) {
                    result.add(buildPair(currentAi.toString(), currentCandidate.toString(), currentEntries));
                    currentAi.setLength(0);
                    currentCandidate.setLength(0);
                    currentEntries = new ArrayList<>();
                    if (result.size() >= maxQuestions) {
                        break;
                    }
                }
                if (currentAi.length() > 0) currentAi.append(" ");
                currentAi.append(entry.getTranscriptText());
                currentEntries.add(entry);
            } else if ("CANDIDATE".equals(entry.getSpeaker())) {
                if (currentAi.length() == 0) {
                    currentAi.append("Candidate opening response");
                }
                if (currentCandidate.length() > 0) currentCandidate.append(" ");
                currentCandidate.append(entry.getTranscriptText());
                currentEntries.add(entry);
            }
        }

        if ((currentAi.length() > 0 || currentCandidate.length() > 0) && result.size() < maxQuestions) {
            if (currentCandidate.length() > 0 || result.isEmpty()) {
                result.add(buildPair(currentAi.toString(), currentCandidate.toString(), currentEntries));
            }
        }
        return result;
    }

    private TurnPair buildPair(String aiText, String candidateText, List<VoiceTranscriptEntry> linked) {
        String q = aiText.isBlank() ? "Spoken interview prompt" : aiText.trim();
        String lower = q.toLowerCase(Locale.ROOT);
        boolean followUp = lower.contains("follow up") || lower.contains("elaborate") || lower.contains("dig deeper");
        return new TurnPair(q, candidateText.trim(), followUp, linked);
    }

    private record TurnPair(
            String questionText,
            String answerText,
            boolean looksLikeFollowUp,
            List<VoiceTranscriptEntry> entries
    ) {}

    private BigDecimal normalizeScore(Map<String, Object> evaluation) {
        Object raw = evaluation.get("score");
        BigDecimal score;
        if (raw == null) {
            @SuppressWarnings("unchecked")
            Map<String, Object> criteria = (Map<String, Object>) evaluation.getOrDefault("criteria", Map.of());
            double sum = criteria.values().stream()
                    .mapToDouble(v -> {
                        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception ex) { return 0; }
                    })
                    .sum();
            int n = criteria.size();
            score = n > 0 ? BigDecimal.valueOf(sum / n * 20.0) : BigDecimal.ZERO;
        } else {
            score = new BigDecimal(String.valueOf(raw));
        }
        return scoringService.clampAndNormalize(score);
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            return Map.of();
        }
    }

    private String toJsonString(List<String> values) {
        try {
            return objectMapper.writeValueAsString(values != null ? values : List.of());
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> parseListFromObject(Object value) {
        if (value == null) return List.of();
        if (value instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return parseStringList(String.valueOf(value));
    }

    private VoiceDto.VoiceTranscriptEntryDto mapEntry(VoiceTranscriptEntry e) {
        return new VoiceDto.VoiceTranscriptEntryDto(
                e.getId().toString(),
                e.getSpeaker(),
                e.getTranscriptText(),
                e.getRealtimeItemId(),
                e.getSequenceIndex(),
                e.isFinal(),
                e.getSpokenAt() != null ? e.getSpokenAt().toString() : null,
                e.getQuestion() != null ? e.getQuestion().getId().toString() : null
        );
    }

    private InterviewDto.InterviewResponse mapInterviewResponse(Interview i) {
        return new InterviewDto.InterviewResponse(
                i.getId().toString(), i.getJobRole(), i.getExperienceLevel(), i.getDifficulty(),
                i.getDurationMinutes(), i.getMaxQuestions(), i.getStatus(), i.getInterviewMode(),
                i.getOverallScore(),
                i.getStartedAt() == null ? null : i.getStartedAt().toString(),
                i.getCompletedAt() == null ? null : i.getCompletedAt().toString(),
                i.getCreatedAt() == null ? null : i.getCreatedAt().toString()
        );
    }
}
