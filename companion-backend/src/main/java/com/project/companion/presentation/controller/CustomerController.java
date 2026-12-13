package com.project.companion.presentation.controller;

import com.project.companion.application.port.in.CancelBookingInPort;
import com.project.companion.application.port.in.CreateBookingInPort;
import com.project.companion.application.port.in.GetCompanionBookedSlotsInPort;
import com.project.companion.application.port.in.GetCustomerBookingsInPort;
import com.project.companion.application.port.in.PayBookingInPort;
import com.project.companion.application.usecase.GetCompanionDetailUseCase;
import com.project.companion.application.usecase.SearchCompanionUseCase;
import com.project.companion.infrastructure.persistence.entity.UserEntity;
import com.project.companion.infrastructure.persistence.repository.CompanionAvailableSlotRepository;
import com.project.companion.presentation.dto.AvailableSlotRequest;
import com.project.companion.presentation.dto.BookingRequest;
import com.project.companion.presentation.dto.PaymentRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/customers")
//@CrossOrigin(origins = "http://localhost:3000") // Mở CORS cho Next.js gọi API
@CrossOrigin(originPatterns = "*")
@RequiredArgsConstructor
public class CustomerController {

    private final SearchCompanionUseCase searchCompanionUseCase;
    // Trong CustomerController.java
    private final CreateBookingInPort createBookingInPort;
    private final GetCustomerBookingsInPort getCustomerBookingsInPort;

    private final CancelBookingInPort cancelBookingInPort;
    private final PayBookingInPort payBookingInPort;
    private final GetCompanionBookedSlotsInPort getCompanionBookedSlotsInPort;
    private final CompanionAvailableSlotRepository companionAvailableSlotRepository;
    @GetMapping("/companions")
    public ResponseEntity<?> search(
            @RequestParam(required = false) String location,
            @RequestParam(required = false) Byte gender,
            @RequestParam(required = false) Integer maxPrice) {

        var result = searchCompanionUseCase.execute(location, gender, maxPrice);
        return ResponseEntity.ok(result);
    }
    private final GetCompanionDetailUseCase getCompanionDetailUseCase; // Nhớ khai báo biến này ở đầu class cùng với searchCompanionUseCase

    @GetMapping("/companions/{id}")
    public ResponseEntity<?> getCompanionDetail(@PathVariable Long id) {
        return ResponseEntity.ok(getCompanionDetailUseCase.execute(id));
    }
    @PostMapping("/bookings")
    public ResponseEntity<?> createBooking(
            @RequestBody BookingRequest request,
            Authentication authentication
    ) {
        try {
            if (authentication != null && authentication.getPrincipal() instanceof UserEntity currentUser) {
                if (request.getCustomerId() == null) {
                    request.setCustomerId(currentUser.getId());
                } else if (!currentUser.getId().equals(request.getCustomerId())) {
                    return ResponseEntity.status(403).body("Bạn chỉ có thể đặt lịch cho tài khoản của mình.");
                }
            }
            String message = createBookingInPort.execute(request);
            return ResponseEntity.ok(message);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
 
    @GetMapping("/{customerId}/bookings")
    public ResponseEntity<?> getBookingHistory(
            @PathVariable Long customerId,
            Authentication authentication
    ) {
        try {
            if (authentication != null && authentication.getPrincipal() instanceof UserEntity currentUser) {
                if (!currentUser.getId().equals(customerId)) {
                    return ResponseEntity.status(403).body("Bạn chỉ có thể xem lịch sử đặt của chính mình.");
                }
            }
            return ResponseEntity.ok(getCustomerBookingsInPort.execute(customerId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API Thanh toán đơn đặt lịch
    @PostMapping("/bookings/{bookingId}/pay")
    public ResponseEntity<?> payBooking(
            @PathVariable Long bookingId,
            @RequestBody(required = false) PaymentRequest request,
            Authentication authentication
    ) {
        try {
            Long customerId = null;
            if (authentication != null && authentication.getPrincipal() instanceof UserEntity currentUser) {
                customerId = currentUser.getId();
            }
            String method = request != null ? request.getPaymentMethod() : "BANK_TRANSFER";
            return ResponseEntity.ok(payBookingInPort.execute(bookingId, customerId, method));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API Hủy lịch đặt
    @DeleteMapping("/bookings/{bookingId}")
    public ResponseEntity<?> cancelBooking(@PathVariable Long bookingId) {
        try {
            return ResponseEntity.ok(cancelBookingInPort.execute(bookingId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API Xem các khung giờ đã bận trong ngày của người đồng hành
    @GetMapping("/companions/{companionId}/booked-slots")
    public ResponseEntity<?> getBookedSlots(
            @PathVariable Long companionId,
            @RequestParam java.time.LocalDate date) {
        try {
            return ResponseEntity.ok(getCompanionBookedSlotsInPort.execute(companionId, date));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API Công khai: Xem lịch rảnh theo tuần của người đồng hành
    @GetMapping("/companions/{companionId}/available-slots")
    public ResponseEntity<List<AvailableSlotRequest>> getAvailableSlots(@PathVariable Long companionId) {
        var slots = companionAvailableSlotRepository.findAllByCompanionIdOrderByDayOfWeekAsc(companionId)
                .stream()
                .map(slot -> new AvailableSlotRequest(
                        slot.getDayOfWeek(),
                        slot.getStartTime(),
                        slot.getEndTime()
                ))
                .toList();
        return ResponseEntity.ok(slots);
    }
}