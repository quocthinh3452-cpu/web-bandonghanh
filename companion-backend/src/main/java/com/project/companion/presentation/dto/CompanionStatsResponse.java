package com.project.companion.presentation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompanionStatsResponse {
    private Long totalEarnings;
    private Long completedBookings;
    private Long pendingBookings;
    private Long cancelledBookings;
}
