package com.project.companion.presentation.dto;

import java.time.LocalTime;

public record AvailableSlotRequest(Integer dayOfWeek, LocalTime startTime, LocalTime endTime) {}
