package com.project.companion.presentation.dto;

public record CompanionProfileResponse(
        Long id,
        String fullName,
        String email,
        String phone,
        Byte gender,
        Integer age,
        String location,
        Integer pricePerHour,
        String avatarUrl,
        String description,
        boolean isAvailable
) {}
