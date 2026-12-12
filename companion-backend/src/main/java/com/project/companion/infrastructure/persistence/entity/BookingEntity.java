package com.project.companion.infrastructure.persistence.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Entity
@Table(name = "bookings")
public class BookingEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", referencedColumnName = "id")
    private UserEntity customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "companion_id", referencedColumnName = "id")
    private UserEntity companion;

    private LocalDate bookingDate;
    private LocalTime startTime;
    private Integer durationHours;
    private String location;
    private Long totalPrice;
    private Byte status;

    @Column(name = "payment_method", length = 30)
    private String paymentMethod;

    @Column(name = "payment_status")
    private Byte paymentStatus = 0; // 0: Chưa thanh toán, 1: Đã thanh toán, 2: Đã hoàn tiền

    @Column(name = "transaction_code", length = 60)
    private String transactionCode;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;
}
