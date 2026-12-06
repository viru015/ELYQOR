package com.mockmate.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockmate.backend.dto.ProfileDto;
import com.mockmate.backend.entity.Profile;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.repository.ProfileRepository;
import com.mockmate.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public ProfileService(ProfileRepository profileRepository, UserRepository userRepository,
                          ObjectMapper objectMapper) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public ProfileDto.ProfileResponse getProfile(User user) {
        Profile profile = profileRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    Profile p = new Profile();
                    p.setUser(user);
                    return profileRepository.save(p);
                });
        return map(profile, user);
    }

    @Transactional
    public ProfileDto.ProfileResponse updateProfile(User user, ProfileDto.ProfileRequest request) {
        Profile profile = profileRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    Profile p = new Profile();
                    p.setUser(user);
                    return p;
                });
        if (request.getTargetRole() != null) {
            profile.setTargetRole(request.getTargetRole());
        }
        if (request.getExperienceLevel() != null) {
            profile.setExperienceLevel(request.getExperienceLevel());
        }
        if (request.getDifficulty() != null) {
            profile.setDifficulty(request.getDifficulty());
        }
        if (request.getSkills() != null) {
            profile.setSkillsJson(toJson(request.getSkills()));
        }
        if (request.getPreferences() != null) {
            profile.setPreferencesJson(toJson(request.getPreferences()));
        }
        profile = profileRepository.save(profile);
        return map(profile, user);
    }

    private ProfileDto.ProfileResponse map(Profile profile, User user) {
        return new ProfileDto.ProfileResponse(
                profile.getId().toString(),
                user.getId().toString(),
                user.getEmail(),
                user.getFullName(),
                profile.getTargetRole(),
                profile.getExperienceLevel(),
                profile.getDifficulty(),
                parseStringList(profile.getSkillsJson()),
                parseMap(profile.getPreferencesJson())
        );
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            return Map.of();
        }
    }

    private String toJson(List<String> values) {
        if (values == null) {
            return "[]";
        }
        try {
            return objectMapper.writeValueAsString(values);
        } catch (Exception e) {
            return "[]";
        }
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return "{}";
        }
    }

}
