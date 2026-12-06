package com.mockmate.backend.service;

import com.mockmate.backend.dto.ProfileDto;
import com.mockmate.backend.entity.Profile;
import com.mockmate.backend.entity.User;
import com.mockmate.backend.repository.ProfileRepository;
import com.mockmate.backend.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProfileServiceTest {

    @Mock ProfileRepository profileRepository;
    @Mock UserRepository userRepository;

    private ProfileService profileService;
    private User user;
    private Profile existingProfile;
    private ArgumentCaptor<Profile> profileCaptor;

    @BeforeEach
    void setUp() {
        profileService = new ProfileService(profileRepository, userRepository, new ObjectMapper());
        profileCaptor = ArgumentCaptor.forClass(Profile.class);

        user = new User("alice@example.com", "hashed", "Alice");
        user.setId(UUID.fromString("11111111-1111-1111-1111-111111111111"));

        existingProfile = new Profile();
        existingProfile.setId(UUID.fromString("22222222-2222-2222-2222-222222222222"));
        existingProfile.setUser(user);
        existingProfile.setTargetRole("Software Engineer");
        existingProfile.setExperienceLevel("Mid");
        existingProfile.setDifficulty("Medium");
        existingProfile.setSkillsJson("[\"Java\",\"Spring Boot\"]");
        existingProfile.setPreferencesJson("{\"interviewFocus\":\"backend\"}");

        when(profileRepository.findByUserId(user.getId())).thenReturn(Optional.of(existingProfile));
        when(profileRepository.save(any(Profile.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void updateProfileFullUpdateReplacesAllFields() {
        ProfileDto.ProfileRequest request = new ProfileDto.ProfileRequest();
        request.setTargetRole("Product Manager");
        request.setExperienceLevel("Senior");
        request.setDifficulty("Hard");
        request.setSkills(List.of("SQL", "Tableau"));
        request.setPreferences(Map.of("interviewFocus", "product"));

        ProfileDto.ProfileResponse res = profileService.updateProfile(user, request);

        verify(profileRepository).save(profileCaptor.capture());
        Profile saved = profileCaptor.getValue();
        assertThat(res.getTargetRole()).isEqualTo("Product Manager");
        assertThat(res.getExperienceLevel()).isEqualTo("Senior");
        assertThat(res.getDifficulty()).isEqualTo("Hard");
        assertThat(saved.getTargetRole()).isEqualTo("Product Manager");
        assertThat(saved.getExperienceLevel()).isEqualTo("Senior");
        assertThat(saved.getDifficulty()).isEqualTo("Hard");
        assertThat(saved.getSkillsJson()).isEqualTo("[\"SQL\",\"Tableau\"]");
    }

    @Test
    void updateProfilePartialUpdatePreservesExistingFields() {
        ProfileDto.ProfileRequest request = new ProfileDto.ProfileRequest();
        request.setTargetRole("Data Scientist");

        ProfileDto.ProfileResponse res = profileService.updateProfile(user, request);

        verify(profileRepository).save(profileCaptor.capture());
        Profile saved = profileCaptor.getValue();
        assertThat(res.getTargetRole()).isEqualTo("Data Scientist");
        assertThat(res.getExperienceLevel()).isEqualTo("Mid");
        assertThat(res.getDifficulty()).isEqualTo("Medium");
        assertThat(saved.getTargetRole()).isEqualTo("Data Scientist");
        assertThat(saved.getExperienceLevel()).isEqualTo("Mid");
        assertThat(saved.getDifficulty()).isEqualTo("Medium");
        assertThat(saved.getSkillsJson()).isEqualTo("[\"Java\",\"Spring Boot\"]");
        assertThat(saved.getPreferencesJson()).isEqualTo("{\"interviewFocus\":\"backend\"}");
    }

    @Test
    void updateProfilePartialUpdateSkillsOnlyPreservesOtherFields() {
        ProfileDto.ProfileRequest request = new ProfileDto.ProfileRequest();
        request.setSkills(List.of("Python", "PyTorch"));

        ProfileDto.ProfileResponse res = profileService.updateProfile(user, request);

        verify(profileRepository).save(profileCaptor.capture());
        Profile saved = profileCaptor.getValue();
        assertThat(res.getTargetRole()).isEqualTo("Software Engineer");
        assertThat(res.getExperienceLevel()).isEqualTo("Mid");
        assertThat(res.getDifficulty()).isEqualTo("Medium");
        assertThat(saved.getTargetRole()).isEqualTo("Software Engineer");
        assertThat(saved.getExperienceLevel()).isEqualTo("Mid");
        assertThat(saved.getDifficulty()).isEqualTo("Medium");
        assertThat(saved.getSkillsJson()).isEqualTo("[\"Python\",\"PyTorch\"]");
        assertThat(saved.getPreferencesJson()).isEqualTo("{\"interviewFocus\":\"backend\"}");
    }

    @Test
    void updateProfileCreatesProfileWhenNoneExists() {
        ProfileDto.ProfileRequest request = new ProfileDto.ProfileRequest();
        request.setTargetRole("DevOps Engineer");

        when(profileRepository.findByUserId(user.getId())).thenReturn(Optional.empty());
        when(profileRepository.save(any(Profile.class))).thenAnswer(inv -> {
            Profile p = inv.getArgument(0);
            p.setId(UUID.fromString("33333333-3333-3333-3333-333333333333"));
            return p;
        });

        ProfileDto.ProfileResponse res = profileService.updateProfile(user, request);

        verify(profileRepository).save(profileCaptor.capture());
        Profile saved = profileCaptor.getValue();
        assertThat(res.getTargetRole()).isEqualTo("DevOps Engineer");
        assertThat(res.getExperienceLevel()).isNull();
        assertThat(res.getDifficulty()).isNull();
        assertThat(saved.getTargetRole()).isEqualTo("DevOps Engineer");
        assertThat(saved.getExperienceLevel()).isNull();
        assertThat(saved.getDifficulty()).isNull();
        assertThat(saved.getSkillsJson()).isEqualTo("[]");
        assertThat(saved.getPreferencesJson()).isEqualTo("{}");
    }
}
