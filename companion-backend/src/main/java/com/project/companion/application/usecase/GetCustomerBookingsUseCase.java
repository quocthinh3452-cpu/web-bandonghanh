package com.project.companion.application.usecase;

import com.project.companion.application.port.in.GetCustomerBookingsInPort;
import com.project.companion.application.port.out.BookingOutPort;
import com.project.companion.presentation.dto.BookingHistoryResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@RequiredArgsConstructor
public class GetCustomerBookingsUseCase implements GetCustomerBookingsInPort {

    private final BookingOutPort bookingOutPort;

    @Override
    @Transactional(readOnly = true)
    public List<BookingHistoryResponse> execute(Long customerId) {
        return bookingOutPort.findBookingsByCustomerId(customerId).stream()
                .map(booking -> BookingHistoryResponse.builder()
                        .bookingId(booking.getId())
                        .companionName(
                                booking.getCompanion() != null && booking.getCompanion().getFullName() != null
                                        ? booking.getCompanion().getFullName()
                                        : "Người đồng hành"
                        )
                        .bookingDate(booking.getBookingDate())
                        .startTime(booking.getStartTime())
                        .durationHours(booking.getDurationHours() != null ? booking.getDurationHours() : 1)
                        .location(booking.getLocation() != null ? booking.getLocation() : "")
                        .totalPrice(booking.getTotalPrice() != null ? booking.getTotalPrice() : 0L)
                        .status(booking.getStatus() != null ? booking.getStatus() : (byte) 0)
                        .paymentMethod(booking.getPaymentMethod() != null ? booking.getPaymentMethod() : "CASH")
                        .paymentStatus(booking.getPaymentStatus() != null ? booking.getPaymentStatus() : (byte) 0)
                        .transactionCode(booking.getTransactionCode())
                        .paidAt(booking.getPaidAt())
                        .build())
                .toList();
    }
}
