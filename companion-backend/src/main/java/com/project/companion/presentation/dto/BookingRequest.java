package com.project.companion.presentation.dto;

import lombok.Data;
import java.time.LocalDate;
import java.time.LocalTime;

@Data
public class BookingRequest {
    private Long companionId;
    private Long customerId;
    private LocalDate bookingDate;
    private LocalTime startTime;
    private Integer durationHours;
    private String location;
    private Long totalPrice;
    private String paymentMethod; // BANK_TRANSFER, MOMO, VNPAY, CASH
    private Boolean paidNow;
}
