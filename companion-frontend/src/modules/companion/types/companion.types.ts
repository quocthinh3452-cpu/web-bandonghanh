import { BookingStatus } from '@/shared/types/common.types';

// Interface thống kê doanh thu
export interface RevenueStats {
  totalEarnings: number;
  completedBookings: number;
  pendingBookings: number;
  cancelledBookings: number;
}

// Interface hồ sơ người đồng hành (dùng trong trang quản lý)
export interface CompanionProfile {
  id: number;
  fullName: string;
  email?: string;
  phone?: string;
  gender: number; // 0: Nữ, 1: Nam
  age: number;
  location: string;
  pricePerHour: number;
  avatarUrl: string;
  description?: string;
  isAvailable: boolean;
}

// Interface đơn đặt lịch (dùng trong trang duyệt lịch)
export interface BookingRequest {
  bookingId: number;
  customerName: string;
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

// Interface khung giờ rảnh
export interface AvailableSlot {
  dayOfWeek: number; // 0: Chủ nhật, 1-6: Thứ 2 - Thứ 7
  startTime: string;
  endTime: string;
}
