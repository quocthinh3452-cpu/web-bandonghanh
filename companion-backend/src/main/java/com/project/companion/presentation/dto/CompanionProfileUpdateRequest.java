package com.project.companion.presentation.dto;

import lombok.Data;

@Data
public class CompanionProfileUpdateRequest {
    private String fullName;
    private Integer pricePerHour;
    private String description;
    private String avatarUrl;
}
