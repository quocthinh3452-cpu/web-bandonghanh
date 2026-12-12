package com.project.companion.presentation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentResponse {
    private Long bookingId;
    private String paymentMethod;
    private Byte paymentStatus;
    private String transactionCode;
    private LocalDateTime paidAt;
    private String message;
}
