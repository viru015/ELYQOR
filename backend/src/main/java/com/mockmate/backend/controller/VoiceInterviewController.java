package com.mockmate.backend.controller;

import com.mockmate.backend.dto.VoiceDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.service.UserService;
import com.mockmate.backend.service.VoiceInterviewService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/voice")
public class VoiceInterviewController {

    private final VoiceInterviewService voiceInterviewService;
    private final UserService userService;

    public VoiceInterviewController(VoiceInterviewService voiceInterviewService, UserService userService) {
        this.voiceInterviewService = voiceInterviewService;
        this.userService = userService;
    }

    @GetMapping("/config")
    public ResponseEntity<VoiceDto.VoiceConfigResponse> getConfig() {
        return ResponseEntity.ok(voiceInterviewService.getConfig());
    }

    @PostMapping("/interviews/{interviewId}/sessions")
    public ResponseEntity<VoiceDto.VoiceSessionResponse> createOrResumeSession(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable("interviewId") UUID interviewId,
            @Valid @RequestBody(required = false) VoiceDto.CreateVoiceSessionRequest request) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        String provider = request != null ? request.getProvider() : null;
        String voice = request != null ? request.getVoice() : null;
        return ResponseEntity.ok(
                voiceInterviewService.createOrResumeSession(interviewId, user.getId(), provider, voice));
    }

    @PostMapping("/interviews/{interviewId}/sessions/{sessionId}/transcripts")
    public ResponseEntity<List<VoiceDto.VoiceTranscriptEntryDto>> saveTranscripts(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable("interviewId") UUID interviewId,
            @PathVariable("sessionId") UUID sessionId,
            @Valid @RequestBody VoiceDto.TranscriptBatchRequest request) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(
                voiceInterviewService.saveTranscriptEntries(interviewId, sessionId, user.getId(), request));
    }

    @GetMapping("/interviews/{interviewId}/transcript")
    public ResponseEntity<List<VoiceDto.VoiceTranscriptEntryDto>> getTranscript(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable("interviewId") UUID interviewId) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(voiceInterviewService.getTranscript(interviewId, user.getId()));
    }

    @PostMapping("/interviews/{interviewId}/sessions/{sessionId}/heartbeat")
    public ResponseEntity<VoiceDto.HeartbeatResponse> heartbeat(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable("interviewId") UUID interviewId,
            @PathVariable("sessionId") UUID sessionId) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(voiceInterviewService.heartbeat(interviewId, sessionId, user.getId()));
    }

    @PostMapping("/interviews/{interviewId}/sessions/{sessionId}/complete")
    public ResponseEntity<VoiceDto.VoiceCompleteResponse> completeSession(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable("interviewId") UUID interviewId,
            @PathVariable("sessionId") UUID sessionId,
            @Valid @RequestBody(required = false) VoiceDto.CompleteVoiceSessionRequest request) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(
                voiceInterviewService.completeVoiceSession(interviewId, sessionId, user.getId(), request));
    }
}
