package com.project.companion.presentation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompanionBookingResponse {
    private Long bookingId;
    private String customerName;
    private LocalDate bookingDate;
    private LocalTime startTime;
    private Integer durationHours;
    private String location;
    private Long totalPrice;
    private Byte status; // 0: Chờ xác nhận, 1: Đã nhận, 2: Đã từ chối/hủy
}
