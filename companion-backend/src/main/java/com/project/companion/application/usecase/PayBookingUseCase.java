package com.project.companion.application.usecase;

import com.project.companion.application.port.in.PayBookingInPort;
import com.project.companion.application.port.out.BookingOutPort;
import com.project.companion.presentation.dto.PaymentResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PayBookingUseCase implements PayBookingInPort {

    private static final Set<String> ONLINE_METHODS = Set.of("BANK_TRANSFER", "MOMO", "VNPAY");

    private final BookingOutPort bookingOutPort;

    @Override
    @Transactional
    public PaymentResponse execute(Long bookingId, Long customerId, String paymentMethod) {
        var booking = bookingOutPort.findBookingById(bookingId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn đặt lịch!"));

        if (customerId != null
                && (booking.getCustomer() == null || !booking.getCustomer().getId().equals(customerId))) {
            throw new RuntimeException("Bạn không có quyền thanh toán đơn đặt lịch này!");
        }

        if (booking.getStatus() != null && booking.getStatus() == 2) {
            throw new RuntimeException("Không thể thanh toán đơn đặt lịch đã bị hủy!");
        }

        if (booking.getPaymentStatus() != null && booking.getPaymentStatus() == 1) {
            throw new RuntimeException("Đơn đặt lịch này đã được thanh toán trước đó!");
        }

        String normalizedMethod = paymentMethod != null && !paymentMethod.isBlank()
                ? paymentMethod.trim().toUpperCase()
                : "BANK_TRANSFER";

        if (!ONLINE_METHODS.contains(normalizedMethod)) {
            throw new RuntimeException("Phương thức thanh toán trực tuyến không hợp lệ!");
        }

        String txCode = "PAY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        LocalDateTime now = LocalDateTime.now();

        booking.setPaymentMethod(normalizedMethod);
        booking.setPaymentStatus((byte) 1);
        booking.setTransactionCode(txCode);
        booking.setPaidAt(now);
        bookingOutPort.saveBooking(booking);

        return PaymentResponse.builder()
                .bookingId(booking.getId())
                .paymentMethod(normalizedMethod)
                .paymentStatus((byte) 1)
                .transactionCode(txCode)
                .paidAt(now)
                .message("Thanh toán thành công! Mã giao dịch: " + txCode)
                .build();
    }
}
