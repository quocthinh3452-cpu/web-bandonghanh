package com.project.companion.application.port.in;

import com.project.companion.presentation.dto.PaymentResponse;

public interface PayBookingInPort {
    PaymentResponse execute(Long bookingId, Long customerId, String paymentMethod);
}
