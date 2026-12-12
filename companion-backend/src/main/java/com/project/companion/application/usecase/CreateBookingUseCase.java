package com.project.companion.application.usecase;

import com.project.companion.application.port.in.CreateBookingInPort;
import com.project.companion.application.port.out.BookingOutPort;
import com.project.companion.infrastructure.persistence.entity.BookingEntity;
import com.project.companion.infrastructure.persistence.entity.CompanionAvailableSlotEntity;
import com.project.companion.infrastructure.persistence.repository.CompanionAvailableSlotRepository;
import com.project.companion.infrastructure.persistence.repository.CompanionRepository;
import com.project.companion.presentation.dto.BookingRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CreateBookingUseCase implements CreateBookingInPort {

    private static final Set<String> ALLOWED_PAYMENT_METHODS = Set.of(
            "BANK_TRANSFER", "MOMO", "VNPAY", "CASH"
    );

    private final BookingOutPort bookingOutPort;
    private final CompanionAvailableSlotRepository companionAvailableSlotRepository;
    private final CompanionRepository companionRepository;

    @Override
    @Transactional
    public String execute(BookingRequest request) {
        if (request.getBookingDate() == null || request.getStartTime() == null) {
            throw new RuntimeException("Vui lòng chọn ngày và giờ đặt lịch!");
        }
        if (request.getBookingDate().isBefore(LocalDate.now())) {
            throw new RuntimeException("Không thể đặt lịch cho ngày đã qua!");
        }
        if (request.getDurationHours() == null || request.getDurationHours() < 1 || request.getDurationHours() > 24) {
            throw new RuntimeException("Thời lượng thuê phải từ 1 đến 24 giờ!");
        }
        if (request.getLocation() == null || request.getLocation().isBlank()) {
            throw new RuntimeException("Vui lòng nhập địa điểm gặp mặt!");
        }

        LocalDateTime bookingStart = request.getBookingDate().atTime(request.getStartTime());
        if (bookingStart.isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Không thể đặt lịch cho khung giờ đã qua!");
        }
        LocalDateTime bookingEnd = bookingStart.plusHours(request.getDurationHours());

        var customer = bookingOutPort.findUserById(request.getCustomerId())
                .orElseThrow(() -> new RuntimeException("Khách hàng không tồn tại"));
        var companion = bookingOutPort.findUserById(request.getCompanionId())
                .orElseThrow(() -> new RuntimeException("Người đồng hành không tồn tại"));

        if (!"COMPANION".equalsIgnoreCase(companion.getRole())) {
            throw new RuntimeException("Tài khoản được chọn không phải là người đồng hành!");
        }
        if (customer.getId().equals(companion.getId())) {
            throw new RuntimeException("Bạn không thể tự đặt lịch cho chính mình!");
        }

        // Kiểm tra lịch rảnh của người đồng hành (nếu đã thiết lập)
        List<CompanionAvailableSlotEntity> availableSlots =
                companionAvailableSlotRepository.findAllByCompanionIdOrderByDayOfWeekAsc(companion.getId());

        if (!availableSlots.isEmpty()) {
            int dayOfWeek = request.getBookingDate().getDayOfWeek().getValue() % 7;
            CompanionAvailableSlotEntity matchingSlot = availableSlots.stream()
                    .filter(slot -> slot.getDayOfWeek() != null && slot.getDayOfWeek() == dayOfWeek)
                    .findFirst()
                    .orElseThrow(() -> new RuntimeException(
                            "Người đồng hành không nhận lịch vào " + formatDayName(dayOfWeek) + "!"
                    ));

            LocalDateTime slotStart = request.getBookingDate().atTime(matchingSlot.getStartTime());
            LocalDateTime slotEnd = request.getBookingDate().atTime(matchingSlot.getEndTime());

            if (bookingStart.isBefore(slotStart) || bookingEnd.isAfter(slotEnd)) {
                throw new RuntimeException(
                        "Khung giờ đặt phải nằm trong lịch rảnh ("
                                + matchingSlot.getStartTime().toString().substring(0, 5)
                                + " - "
                                + matchingSlot.getEndTime().toString().substring(0, 5)
                                + ")!"
                );
            }
        }

        // Kiểm tra trùng lịch trong ngày đã chọn
        var existingBookings = bookingOutPort.findActiveBookingsByCompanionAndDate(
                request.getCompanionId(), request.getBookingDate()
        );

        for (BookingEntity existing : existingBookings) {
            LocalDateTime existStart = existing.getBookingDate().atTime(existing.getStartTime());
            int existHours = existing.getDurationHours() != null ? existing.getDurationHours() : 1;
            LocalDateTime existEnd = existStart.plusHours(existHours);

            if (bookingStart.isBefore(existEnd) && bookingEnd.isAfter(existStart)) {
                throw new RuntimeException(
                        "Khung giờ " + existing.getStartTime().toString().substring(0, 5)
                                + " - " + existEnd.toLocalTime().toString().substring(0, 5)
                                + " đã có người đặt!"
                );
            }
        }

        Long totalPrice = companionRepository.findById(companion.getId())
                .map(profile -> profile.getPricePerHour() != null && profile.getPricePerHour() > 0
                        ? profile.getPricePerHour().longValue() * request.getDurationHours()
                        : null)
                .orElse(null);

        if (totalPrice == null) {
            totalPrice = request.getTotalPrice() != null ? request.getTotalPrice() : 0L;
        }

        String paymentMethod = request.getPaymentMethod() != null && !request.getPaymentMethod().isBlank()
                ? request.getPaymentMethod().trim().toUpperCase()
                : "CASH";
        if (!ALLOWED_PAYMENT_METHODS.contains(paymentMethod)) {
            throw new RuntimeException("Phương thức thanh toán không hợp lệ!");
        }

        boolean paidOnlineNow = Boolean.TRUE.equals(request.getPaidNow()) && !"CASH".equals(paymentMethod);

        BookingEntity booking = new BookingEntity();
        booking.setCustomer(customer);
        booking.setCompanion(companion);
        booking.setBookingDate(request.getBookingDate());
        booking.setStartTime(request.getStartTime());
        booking.setDurationHours(request.getDurationHours());
        booking.setLocation(request.getLocation().trim());
        booking.setTotalPrice(totalPrice);
        booking.setStatus((byte) 0);
        booking.setPaymentMethod(paymentMethod);

        if (paidOnlineNow) {
            String txCode = "PAY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            booking.setPaymentStatus((byte) 1);
            booking.setTransactionCode(txCode);
            booking.setPaidAt(LocalDateTime.now());
        } else {
            booking.setPaymentStatus((byte) 0);
        }

        bookingOutPort.saveBooking(booking);
        return paidOnlineNow
                ? "Đặt lịch và thanh toán thành công! Chờ người đồng hành xác nhận."
                : "Đặt lịch thành công! Chờ người đồng hành xác nhận.";
    }

    private String formatDayName(int dayOfWeek) {
        return switch (dayOfWeek) {
            case 0 -> "Chủ nhật";
            case 1 -> "Thứ 2";
            case 2 -> "Thứ 3";
            case 3 -> "Thứ 4";
            case 4 -> "Thứ 5";
            case 5 -> "Thứ 6";
            case 6 -> "Thứ 7";
            default -> "ngày này";
        };
    }
}
