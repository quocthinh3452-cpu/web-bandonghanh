package com.project.companion.presentation.dto;

import lombok.Data;

@Data
public class CompanionProfileUpdateRequest {
    private String fullName;
    private String phone;
    private Byte gender; // 0: Nữ, 1: Nam
    private Integer age;
    private String location;
    private Integer pricePerHour;
    private String description;
    private String avatarUrl;
}
