package com.project.companion.presentation.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Builder
public class BookingHistoryResponse {
    private Long bookingId;
    private String companionName;
    private LocalDate bookingDate;
    private LocalTime startTime;
    private Integer durationHours;
    private String location;
    private Long totalPrice;
    private Byte status; // 0: Chờ xác nhận, 1: Đã nhận, 2: Đã hủy
    private String paymentMethod;
    private Byte paymentStatus; // 0: Chưa thanh toán, 1: Đã thanh toán, 2: Đã hoàn tiền
    private String transactionCode;
    private LocalDateTime paidAt;
}
