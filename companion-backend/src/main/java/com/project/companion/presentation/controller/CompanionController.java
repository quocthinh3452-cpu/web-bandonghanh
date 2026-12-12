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
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companions")
@RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:3000")
public class CompanionController {

    private static final Set<String> ALLOWED_IMAGE_EXTENSIONS = Set.of(
            "jpg", "jpeg", "png", "webp", "gif", "jfif"
    );

    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "image/gif"
    );

    private static final long MAX_AVATAR_BYTES = 5L * 1024 * 1024;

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

        if (companionId != null && !currentUser.getId().equals(companionId)) {
            throw new AccessDeniedException(
                    "Bạn chỉ được truy cập dữ liệu của chính mình."
            );
        }

        return currentUser;
    }

    private UserEntity loadManagedUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản người dùng."
                ));
    }

    private CompanionProfileEntity getOrCreateProfile(UserEntity managedUser) {
        return companionRepository.findById(managedUser.getId())
                .orElseGet(() -> {
                    CompanionProfileEntity created = new CompanionProfileEntity();
                    created.setUser(managedUser);
                    created.setGender("Nữ".equalsIgnoreCase(managedUser.getGender()) ? (byte) 0 : (byte) 1);
                    created.setAge(managedUser.getAge() != null ? managedUser.getAge() : 22);
                    created.setLocation(managedUser.getLocation() != null ? managedUser.getLocation() : "Hồ Chí Minh");
                    created.setPricePerHour(
                            managedUser.getPricePerHour() != null && managedUser.getPricePerHour() > 0
                                    ? managedUser.getPricePerHour().intValue()
                                    : 200000
                    );
                    created.setDescription(managedUser.getBio() != null ? managedUser.getBio() : "");
                    return companionRepository.save(created);
                });
    }

    // ==============================
    // 1. LẤY HỒ SƠ NGƯỜI ĐỒNG HÀNH
    // ==============================

    @GetMapping("/{companionId}/profile")
    @Transactional
    public CompanionProfileResponse getProfile(
            @PathVariable Long companionId,
            Authentication authentication
    ) {
        requireCompanion(companionId, authentication);
        UserEntity user = loadManagedUser(companionId);
        CompanionProfileEntity profile = getOrCreateProfile(user);
        return toResponse(user, profile);
    }

    // ==============================
    // 2. CẬP NHẬT HỒ SƠ (JSON)
    // ==============================

    @PutMapping(value = "/{companionId}/profile", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Transactional
    public ResponseEntity<String> updateProfile(
            @PathVariable Long companionId,
            @RequestBody CompanionProfileUpdateRequest request,
            Authentication authentication
    ) {
        requireCompanion(companionId, authentication);
        UserEntity user = loadManagedUser(companionId);
        CompanionProfileEntity profile = getOrCreateProfile(user);

        applyProfileUpdate(user, profile, request);
        if (request.getAvatarUrl() != null && !request.getAvatarUrl().isBlank()) {
            profile.setAvatarUrl(request.getAvatarUrl().trim());
        }

        userRepository.save(user);
        companionRepository.save(profile);

        return ResponseEntity.ok("Đã lưu thông tin hồ sơ.");
    }

    // ==============================
    // 2A. CẬP NHẬT HỒ SƠ KÈM FILE ẢNH (MULTIPART)
    // ==============================

    @PutMapping(value = "/{companionId}/profile", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<String> updateProfileWithFile(
            @PathVariable Long companionId,
            @RequestParam("fullName") String fullName,
            @RequestParam(value = "phone", required = false) String phone,
            @RequestParam(value = "gender", required = false) Byte gender,
            @RequestParam(value = "age", required = false) Integer age,
            @RequestParam(value = "location", required = false) String location,
            @RequestParam("pricePerHour") Integer pricePerHour,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "file", required = false) MultipartFile file,
            Authentication authentication
    ) {
        requireCompanion(companionId, authentication);
        UserEntity user = loadManagedUser(companionId);
        CompanionProfileEntity profile = getOrCreateProfile(user);

        CompanionProfileUpdateRequest request = new CompanionProfileUpdateRequest();
        request.setFullName(fullName);
        request.setPhone(phone);
        request.setGender(gender);
        request.setAge(age);
        request.setLocation(location);
        request.setPricePerHour(pricePerHour);
        request.setDescription(description);

        applyProfileUpdate(user, profile, request);

        if (file != null && !file.isEmpty()) {
            saveAvatarFile(companionId, file, profile);
        }

        userRepository.save(user);
        companionRepository.save(profile);

        return ResponseEntity.ok("Đã lưu thông tin hồ sơ.");
    }

    private void applyProfileUpdate(
            UserEntity user,
            CompanionProfileEntity profile,
            CompanionProfileUpdateRequest request
    ) {
        if (request.getFullName() == null || request.getFullName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên hiển thị không được để trống."
            );
        }

        if (request.getPricePerHour() == null || request.getPricePerHour() <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Giá mỗi giờ phải lớn hơn 0."
            );
        }

        user.setFullName(request.getFullName().trim());
        user.setPricePerHour(request.getPricePerHour().longValue());
        user.setBio(request.getDescription());

        if (request.getPhone() != null) {
            String trimmedPhone = request.getPhone().trim();
            if (!trimmedPhone.isEmpty() && !trimmedPhone.matches("^[0-9+\\-\\s]{8,15}$")) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Số điện thoại không hợp lệ (8-15 chữ số)."
                );
            }
            user.setPhone(trimmedPhone.isEmpty() ? null : trimmedPhone);
        }

        if (request.getGender() != null) {
            if (request.getGender() != 0 && request.getGender() != 1) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Giới tính không hợp lệ (0: Nữ, 1: Nam)."
                );
            }
            profile.setGender(request.getGender());
            user.setGender(request.getGender() == 0 ? "Nữ" : "Nam");
        }

        if (request.getAge() != null) {
            if (request.getAge() < 18 || request.getAge() > 100) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Tuổi phải từ 18 đến 100."
                );
            }
            profile.setAge(request.getAge());
            user.setAge(request.getAge());
        }

        if (request.getLocation() != null) {
            String trimmedLocation = request.getLocation().trim();
            if (trimmedLocation.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Khu vực không được để trống."
                );
            }
            profile.setLocation(trimmedLocation);
            user.setLocation(trimmedLocation);
        }

        profile.setPricePerHour(request.getPricePerHour());
        profile.setDescription(request.getDescription());
    }

    // ==============================
    // 2B. TẢI LÊN ẢNH ĐẠI DIỆN (FILE)
    // ==============================

    @RequestMapping(
            value = "/{companionId}/avatar",
            method = {RequestMethod.POST, RequestMethod.PUT},
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public ResponseEntity<Map<String, String>> uploadAvatar(
            @PathVariable Long companionId,
            @RequestParam("file") MultipartFile file,
            Authentication authentication
    ) {
        requireCompanion(companionId, authentication);

        UserEntity user = loadManagedUser(companionId);
        CompanionProfileEntity profile = getOrCreateProfile(user);
        String avatarUrl = saveAvatarFile(companionId, file, profile);
        companionRepository.save(profile);

        return ResponseEntity.ok(Map.of("avatarUrl", avatarUrl));
    }

    private String saveAvatarFile(
            Long companionId,
            MultipartFile file,
            CompanionProfileEntity profile
    ) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng chọn một tệp ảnh."
            );
        }

        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Ảnh đại diện không được vượt quá 5MB."
            );
        }

        String contentType = file.getContentType();
        String originalExt = extractExtension(file.getOriginalFilename());
        boolean validContentType = contentType != null && ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase());
        boolean validExtension = originalExt != null && ALLOWED_IMAGE_EXTENSIONS.contains(originalExt);

        if (!validContentType && !validExtension) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Chỉ hỗ trợ tệp ảnh JPG, PNG, WEBP hoặc GIF."
            );
        }

        String extension = resolveExtension(originalExt, contentType);
        String filename = "companion-" + companionId + "-" + UUID.randomUUID() + "." + extension;

        Path avatarDir = Paths.get("uploads", "avatars").toAbsolutePath().normalize();
        try {
            Files.createDirectories(avatarDir);
            Path targetPath = avatarDir.resolve(filename).normalize();
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Không thể lưu ảnh đại diện lên máy chủ."
            );
        }

        deleteOldLocalAvatar(profile.getAvatarUrl(), avatarDir);

        String avatarUrl = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/uploads/avatars/")
                .path(filename)
                .toUriString();

        profile.setAvatarUrl(avatarUrl);
        return avatarUrl;
    }

    private void deleteOldLocalAvatar(String oldAvatarUrl, Path avatarDir) {
        if (oldAvatarUrl == null || !oldAvatarUrl.contains("/uploads/avatars/")) {
            return;
        }
        try {
            String oldFileName = oldAvatarUrl.substring(oldAvatarUrl.lastIndexOf("/uploads/avatars/") + "/uploads/avatars/".length());
            if (!oldFileName.isBlank() && !oldFileName.contains("..") && !oldFileName.contains("/") && !oldFileName.contains("\\")) {
                Files.deleteIfExists(avatarDir.resolve(oldFileName).normalize());
            }
        } catch (IOException ignored) {
            // Bỏ qua nếu không thể xóa tệp cũ
        }
    }

    private String extractExtension(String originalFilename) {
        if (originalFilename == null || !originalFilename.contains(".")) {
            return null;
        }
        return originalFilename.substring(originalFilename.lastIndexOf('.') + 1).toLowerCase();
    }

    private String resolveExtension(String originalExt, String contentType) {
        if (originalExt != null && ALLOWED_IMAGE_EXTENSIONS.contains(originalExt)) {
            return "jfif".equals(originalExt) ? "jpg" : originalExt;
        }
        if (contentType == null) {
            return "jpg";
        }
        return switch (contentType.toLowerCase()) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "image/gif" -> "gif";
            default -> "jpg";
        };
    }

    // ==============================
    // 3. LẤY LỊCH RẢNH
    // ==============================

    @GetMapping("/{companionId}/slots")
    @Transactional(readOnly = true)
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
        slotRepository.flush();

        List<CompanionAvailableSlotEntity> entities = requests.stream()
                .map(request -> {
                    CompanionAvailableSlotEntity entity = new CompanionAvailableSlotEntity();
                    entity.setCompanionId(companionId);
                    entity.setDayOfWeek(request.dayOfWeek());
                    entity.setStartTime(request.startTime());
                    entity.setEndTime(request.endTime());
                    return entity;
                })
                .toList();

        if (!entities.isEmpty()) {
            slotRepository.saveAll(entities);
        }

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
                .findByCompanionIdWithCustomer(companionId)
                .stream()
                .map(booking -> CompanionBookingResponse.builder()
                        .bookingId(booking.getId())
                        .customerName(
                                booking.getCustomer() != null && booking.getCustomer().getFullName() != null
                                        ? booking.getCustomer().getFullName()
                                        : "Khách hàng"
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
                        .build()
                )
                .toList();
    }

    // ==============================
    // 6. XÁC NHẬN / TỪ CHỐI LỊCH ĐẶT
    // ==============================

    @PutMapping("/bookings/{bookingId}/confirm")
    @Transactional
    public ResponseEntity<String> confirmBooking(
            @PathVariable Long bookingId,
            Authentication authentication
    ) {
        updateBookingStatus(bookingId, (byte) 1, authentication);
        return ResponseEntity.ok("Đã xác nhận đơn đặt lịch thành công!");
    }

    @PutMapping("/bookings/{bookingId}/reject")
    @Transactional
    public ResponseEntity<String> rejectBooking(
            @PathVariable Long bookingId,
            Authentication authentication
    ) {
        updateBookingStatus(bookingId, (byte) 2, authentication);
        return ResponseEntity.ok("Đã từ chối đơn đặt lịch.");
    }

    private void updateBookingStatus(
            Long bookingId,
            byte targetStatus,
            Authentication authentication
    ) {
        UserEntity currentUser = requireCompanion(null, authentication);

        BookingEntity booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy đơn đặt."
                ));

        if (booking.getCompanion() == null
                || !booking.getCompanion().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Bạn không có quyền xử lý đơn này.");
        }

        if (booking.getStatus() != null && booking.getStatus() != 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Chỉ có thể xử lý đơn đang ở trạng thái chờ xác nhận."
            );
        }

        booking.setStatus(targetStatus);
        if (targetStatus == 2 && booking.getPaymentStatus() != null && booking.getPaymentStatus() == 1) {
            booking.setPaymentStatus((byte) 2);
        }
        bookingRepository.save(booking);
    }

    // ==============================
    // 7. THỐNG KÊ LỊCH ĐẶT
    // ==============================

    @GetMapping("/{companionId}/stats")
    @Transactional(readOnly = true)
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

    private CompanionProfileResponse toResponse(
            UserEntity user,
            CompanionProfileEntity profile
    ) {
        return new CompanionProfileResponse(
                profile.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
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
