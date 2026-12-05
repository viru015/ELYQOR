package com.mockmate.backend.controller;

import com.mockmate.backend.dto.ProfileDto;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.service.ProfileService;
import com.mockmate.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private final ProfileService profileService;
    private final UserService userService;

    public ProfileController(ProfileService profileService, UserService userService) {
        this.profileService = profileService;
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<ProfileDto.ProfileResponse> getProfile(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(profileService.getProfile(user));
    }

    @PutMapping
    public ResponseEntity<ProfileDto.ProfileResponse> updateProfile(@AuthenticationPrincipal UserDetails userDetails,
                                                                    @Valid @RequestBody ProfileDto.ProfileRequest request) {
        User user = userService.getUserByEmail(userDetails.getUsername());
        return ResponseEntity.ok(profileService.updateProfile(user, request));
    }
}
