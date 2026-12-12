import { BookingStatus } from '@/shared/types/common.types';

// Interface Companion hiển thị trên trang khách hàng
export interface Companion {
  id: number;
  fullName: string;
  gender: number; // 0: Nữ, 1: Nam
  age: number;
  location: string;
  pricePerHour: number;
  bio?: string;
  avatarUrl: string;
  description?: string;
}

// Interface request đặt lịch
export interface BookingRequest {
  companionId: number;
  customerId: number;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  location: string;
  totalPrice: number;
  paymentMethod?: string;
  paidNow?: boolean;
}

// Interface lịch sử đặt lịch
export interface BookingHistory {
  bookingId: number;
  companionName: string;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  location: string;
  totalPrice: number;
  status: BookingStatus;
  paymentMethod?: string;
  paymentStatus?: number; // 0: Chưa thanh toán, 1: Đã thanh toán, 2: Đã hoàn tiền
  transactionCode?: string;
  paidAt?: string;
}

export interface PaymentResponse {
  bookingId: number;
  paymentMethod: string;
  paymentStatus: number;
  transactionCode: string;
  paidAt: string;
  message: string;
}

export interface CompanionAvailableSlot {
  dayOfWeek: number; // 0: Chủ nhật, 1-6: Thứ 2 - Thứ 7
  startTime: string;
  endTime: string;
}
