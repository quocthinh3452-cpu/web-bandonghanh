package com.project.companion.presentation.dto;

public record CompanionProfileResponse(
        Long id,
        String fullName,
        Byte gender,
        Integer age,
        String location,
        Integer pricePerHour,
        String avatarUrl,
        String description,
        boolean isAvailable
) {}
