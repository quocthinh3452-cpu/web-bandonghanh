
package com.project.companion.presentation.controller;

import com.project.companion.infrastructure.persistence.entity.BookingEntity;
import com.project.companion.infrastructure.persistence.entity.CompanionAvailableSlotEntity;
import com.project.companion.infrastructure.persistence.entity.CompanionProfileEntity;
import com.project.companion.infrastructure.persistence.entity.UserEntity;

import com.project.companion.infrastructure.persistence.repository.BookingRepository;
import com.project.companion.infrastructure.persistence.repository.CompanionAvailableSlotRepository;
import com.project.companion.infrastructure.persistence.repository.CompanionRepository;
import com.project.companion.infrastructure.persistence.repository.UserRepository;

import com.project.companion.presentation.dto.AvailableSlotRequest;
import com.project.companion.presentation.dto.CompanionBookingResponse;
import com.project.companion.presentation.dto.CompanionProfileResponse;
import com.project.companion.presentation.dto.CompanionProfileUpdateRequest;
import com.project.companion.presentation.dto.CompanionStatsResponse;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/companions")
@RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:3000")
public class CompanionController {

    private final CompanionRepository companionRepository;
    private final CompanionAvailableSlotRepository slotRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;

    // Kiểm tra tài khoản người đồng hành
    private UserEntity requireCompanion(
            Long companionId,
            Authentication authentication
    ) {

        if (authentication == null
                || !(authentication.getPrincipal() instanceof UserEntity currentUser)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Vui lòng đăng nhập lại."
            );
        }

        if (!"COMPANION".equalsIgnoreCase(currentUser.getRole())) {
            throw new AccessDeniedException(
                    "Tài khoản không có quyền người đồng hành."
            );
        }

        if (!currentUser.getId().equals(companionId)) {
            throw new AccessDeniedException(
                    "Bạn chỉ được chỉnh sửa hồ sơ của chính mình."
            );
        }

        return currentUser;
    }

    // ==============================
    // 1. LẤY HỒ SƠ NGƯỜI ĐỒNG HÀNH
    // ==============================

    @GetMapping("/{companionId}/profile")
    public CompanionProfileResponse getProfile(
            @PathVariable Long companionId,
            Authentication authentication
    ) {

        UserEntity user = requireCompanion(companionId, authentication);

        CompanionProfileEntity profile = companionRepository.findById(companionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Chưa có hồ sơ người đồng hành."
                ));

        return toResponse(user, profile);
    }

    // ==============================
    // 2. CẬP NHẬT HỒ SƠ
    // ==============================

    @PutMapping("/{companionId}/profile")
    @Transactional
    public ResponseEntity<String> updateProfile(
            @PathVariable Long companionId,
            @RequestBody CompanionProfileUpdateRequest request,
            Authentication authentication
    ) {

        UserEntity user = requireCompanion(companionId, authentication);

        if (request.getFullName() == null
                || request.getFullName().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên hiển thị không được để trống."
            );
        }

        if (request.getPricePerHour() == null
                || request.getPricePerHour() <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Giá mỗi giờ phải lớn hơn 0."
            );
        }

        CompanionProfileEntity profile = companionRepository.findById(companionId)
                .orElseGet(() -> {
                    CompanionProfileEntity created =
                            new CompanionProfileEntity();

                    created.setUserId(companionId);
                    created.setUser(user);

                    return created;
                });

        user.setFullName(request.getFullName().trim());
        user.setPricePerHour(request.getPricePerHour().longValue());
        user.setBio(request.getDescription());

        profile.setPricePerHour(request.getPricePerHour());
        profile.setDescription(request.getDescription());
        profile.setAvatarUrl(request.getAvatarUrl());
        profile.setUser(user);

        userRepository.save(user);
        companionRepository.save(profile);

        return ResponseEntity.ok("Đã lưu thông tin hồ sơ.");
    }

    // ==============================
    // 3. LẤY LỊCH RẢNH
    // ==============================

    @GetMapping("/{companionId}/slots")
    public List<AvailableSlotRequest> getSlots(
            @PathVariable Long companionId,
            Authentication authentication
    ) {

        requireCompanion(companionId, authentication);

        return slotRepository
                .findAllByCompanionIdOrderByDayOfWeekAsc(companionId)
                .stream()
                .map(slot -> new AvailableSlotRequest(
                        slot.getDayOfWeek(),
                        slot.getStartTime(),
                        slot.getEndTime()
                ))
                .toList();
    }

    // ==============================
    // 4. CẬP NHẬT LỊCH RẢNH
    // ==============================

    @PutMapping("/{companionId}/slots")
    @Transactional
    public ResponseEntity<String> updateSlots(
            @PathVariable Long companionId,
            @RequestBody List<AvailableSlotRequest> requests,
            Authentication authentication
    ) {

        requireCompanion(companionId, authentication);

        for (AvailableSlotRequest slot : requests) {

            if (slot.dayOfWeek() == null
                    || slot.dayOfWeek() < 0
                    || slot.dayOfWeek() > 6
                    || slot.startTime() == null
                    || slot.endTime() == null
                    || !slot.endTime().isAfter(slot.startTime())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Khung giờ không hợp lệ."
                );
            }
        }

        slotRepository.deleteAllByCompanionId(companionId);

        List<CompanionAvailableSlotEntity> entities =
                requests.stream().map(request -> {

                    CompanionAvailableSlotEntity entity =
                            new CompanionAvailableSlotEntity();

                    entity.setCompanionId(companionId);
                    entity.setDayOfWeek(request.dayOfWeek());
                    entity.setStartTime(request.startTime());
                    entity.setEndTime(request.endTime());

                    return entity;

                }).toList();

        slotRepository.saveAll(entities);

        return ResponseEntity.ok("Đã lưu lịch rảnh.");
    }

    // ==============================
    // 5. LẤY DANH SÁCH LỊCH ĐẶT
    // ==============================

    @GetMapping("/{companionId}/bookings")
    @Transactional(readOnly = true)
    public List<CompanionBookingResponse> getBookings(
            @PathVariable Long companionId,
            Authentication authentication
    ) {

        requireCompanion(companionId, authentication);

        return bookingRepository
                .findByCompanionIdOrderByBookingDateDesc(companionId)
                .stream()
                .map(booking -> CompanionBookingResponse.builder()

                        .bookingId(booking.getId())

                        .customerName(
                                booking.getCustomer() != null
                                        ? booking.getCustomer().getFullName()
                                        : "Khách hàng"
                        )

                        .bookingDate(booking.getBookingDate())

                        .startTime(booking.getStartTime())

                        .durationHours(booking.getDurationHours())

                        .location(booking.getLocation())

                        .totalPrice(booking.getTotalPrice())

                        .status(booking.getStatus())

                        .build()
                )
                .toList();
    }

    // ==============================
    // 6. XÁC NHẬN LỊCH ĐẶT
    // ==============================

    @PutMapping("/bookings/{bookingId}/confirm")
    @Transactional
    public ResponseEntity<String> confirmBooking(
            @PathVariable Long bookingId,
            Authentication authentication
    ) {

        if (authentication == null
                || !(authentication.getPrincipal() instanceof UserEntity currentUser)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Vui lòng đăng nhập lại."
            );
        }

        if (!"COMPANION".equalsIgnoreCase(currentUser.getRole())) {
            throw new AccessDeniedException(
                    "Tài khoản không có quyền người đồng hành."
            );
        }

        BookingEntity booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy đơn đặt."
                ));

        if (booking.getCompanion() == null
                || !booking.getCompanion().getId().equals(currentUser.getId())) {

            throw new AccessDeniedException(
                    "Bạn không có quyền duyệt đơn này."
            );
        }

        booking.setStatus((byte) 1);

        bookingRepository.save(booking);

        return ResponseEntity.ok(
                "Đã xác nhận đơn đặt lịch thành công!"
        );
    }

    // ==============================
    // 7. TỪ CHỐI LỊCH ĐẶT
    // ==============================

    @PutMapping("/bookings/{bookingId}/reject")
    @Transactional
    public ResponseEntity<String> rejectBooking(
            @PathVariable Long bookingId,
            Authentication authentication
    ) {

        if (authentication == null
                || !(authentication.getPrincipal() instanceof UserEntity currentUser)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Vui lòng đăng nhập lại."
            );
        }

        if (!"COMPANION".equalsIgnoreCase(currentUser.getRole())) {
            throw new AccessDeniedException(
                    "Tài khoản không có quyền người đồng hành."
            );
        }

        BookingEntity booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy đơn đặt."
                ));

        if (booking.getCompanion() == null
                || !booking.getCompanion().getId().equals(currentUser.getId())) {

            throw new AccessDeniedException(
                    "Bạn không có quyền từ chối đơn này."
            );
        }

        booking.setStatus((byte) 2);

        bookingRepository.save(booking);

        return ResponseEntity.ok(
                "Đã từ chối đơn đặt lịch."
        );
    }

    // ==============================
    // 8. THỐNG KÊ LỊCH ĐẶT
    // ==============================

    @GetMapping("/{companionId}/stats")
    public CompanionStatsResponse getStats(
            @PathVariable Long companionId,
            Authentication authentication
    ) {

        requireCompanion(companionId, authentication);

        List<BookingEntity> bookings =
                bookingRepository.findByCompanionIdOrderByBookingDateDesc(companionId);

        long completed = bookings.stream()
                .filter(b -> b.getStatus() != null && b.getStatus() == 1)
                .count();

        long pending = bookings.stream()
                .filter(b -> b.getStatus() != null && b.getStatus() == 0)
                .count();

        long cancelled = bookings.stream()
                .filter(b -> b.getStatus() != null && b.getStatus() == 2)
                .count();

        long earnings = bookings.stream()
                .filter(b -> b.getStatus() != null
                        && b.getStatus() == 1
                        && b.getTotalPrice() != null)
                .mapToLong(BookingEntity::getTotalPrice)
                .sum();

        return CompanionStatsResponse.builder()
                .completedBookings(completed)
                .pendingBookings(pending)
                .cancelledBookings(cancelled)
                .totalEarnings(earnings)
                .build();
    }

    // ==============================
    // CHUYỂN HỒ SƠ THÀNH RESPONSE
    // ==============================

    private CompanionProfileResponse toResponse(
            UserEntity user,
            CompanionProfileEntity profile
    ) {

        return new CompanionProfileResponse(
                profile.getUserId(),
                user.getFullName(),
                profile.getGender(),
                profile.getAge(),
                profile.getLocation(),
                profile.getPricePerHour(),
                profile.getAvatarUrl(),
                profile.getDescription(),
                true
        );
    }
}
