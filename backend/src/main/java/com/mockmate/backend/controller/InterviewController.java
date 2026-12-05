package com.mockmate.backend.controller;

import com.mockmate.backend.dto.AnswerDto;
import com.mockmate.backend.dto.InterviewDto;
import com.mockmate.backend.dto.InterviewDto.InterviewStartResult;
import com.mockmate.backend.dto.InterviewDto.AnswerSubmissionResult;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.service.InterviewService;
import com.mockmate.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/interviews")
public class InterviewController {

    private final InterviewService interviewService;
    private final UserService userService;

    public InterviewController(InterviewService interviewService, UserService userService) {
        this.interviewService = interviewService;
        this.userService = userService;
    }

    @PostMapping
    public ResponseEntity<InterviewDto.InterviewResponse> create(@AuthenticationPrincipal UserDetails userDetails,
                                                                 @Valid @RequestBody InterviewDto.InterviewRequest request) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(interviewService.createInterview(user.getId(), request));
    }

    @GetMapping
    public ResponseEntity<List<InterviewDto.InterviewSummary>> list(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(interviewService.listInterviews(user.getId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<InterviewDto.InterviewResponse> get(@AuthenticationPrincipal UserDetails userDetails,
                                                              @PathVariable("id") UUID id) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(interviewService.getInterview(id, user.getId()));
    }

    @PostMapping("/{id}/start")
    public ResponseEntity<InterviewStartResult> start(@AuthenticationPrincipal UserDetails userDetails,
                                                      @PathVariable("id") UUID id) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(interviewService.startInterview(id, user.getId()));
    }

    @PostMapping("/{id}/questions/{questionId}/answers")
    public ResponseEntity<AnswerSubmissionResult> submitAnswer(@AuthenticationPrincipal UserDetails userDetails,
                                                               @PathVariable("id") UUID id,
                                                               @PathVariable("questionId") UUID questionId,
                                                               @Valid @RequestBody AnswerDto.AnswerSubmitRequest request) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(interviewService.submitAnswer(id, questionId, user.getId(), request));
    }

    @PostMapping("/{id}/end")
    public ResponseEntity<InterviewDto.InterviewResponse> end(@AuthenticationPrincipal UserDetails userDetails,
                                                              @PathVariable("id") UUID id) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(interviewService.endInterview(id, user.getId()));
    }
}
