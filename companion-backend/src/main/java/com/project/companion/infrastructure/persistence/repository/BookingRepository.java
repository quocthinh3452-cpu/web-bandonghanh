package com.project.companion.infrastructure.persistence.repository;

import com.project.companion.infrastructure.persistence.entity.BookingEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface BookingRepository extends JpaRepository<BookingEntity, Long> {
    List<BookingEntity> findByCustomerIdOrderByBookingDateDesc(Long customerId);

    List<BookingEntity> findByCompanionIdOrderByBookingDateDesc(Long companionId);

    @Query("SELECT b FROM BookingEntity b LEFT JOIN FETCH b.companion " +
            "WHERE b.customer.id = :customerId " +
            "ORDER BY b.bookingDate DESC, b.startTime DESC, b.id DESC")
    List<BookingEntity> findByCustomerIdWithCompanion(@Param("customerId") Long customerId);

    @Query("SELECT b FROM BookingEntity b LEFT JOIN FETCH b.customer " +
            "WHERE b.companion.id = :companionId " +
            "ORDER BY b.bookingDate DESC, b.startTime DESC, b.id DESC")
    List<BookingEntity> findByCompanionIdWithCustomer(@Param("companionId") Long companionId);

    // Lấy các lịch đang chờ duyệt (0) hoặc đã xác nhận (1) của người đồng hành trong ngày
    List<BookingEntity> findByCompanionIdAndBookingDateAndStatusIn(
            Long companionId, LocalDate bookingDate, List<Byte> statuses
    );
}