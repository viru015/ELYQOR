package com.mockmate.backend.controller;

import com.mockmate.backend.dto.ReportDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.service.ReportService;
import com.mockmate.backend.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;
    private final UserService userService;

    public ReportController(ReportService reportService, UserService userService) {
        this.reportService = reportService;
        this.userService = userService;
    }

    @GetMapping("/{interviewId}")
    public ResponseEntity<ReportDto.InterviewReport> getReport(@AuthenticationPrincipal UserDetails userDetails,
                                                               @PathVariable("interviewId") UUID interviewId) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(reportService.getReport(interviewId, user.getId()));
    }
}
