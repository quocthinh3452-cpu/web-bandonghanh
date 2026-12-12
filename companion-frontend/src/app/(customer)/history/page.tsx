'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import MessageBox from '@/shared/components/MessageBox';
import PaymentModal, { OnlinePaymentMethod } from '@/modules/customer/components/PaymentModal';
import {
  getBookingHistory,
  cancelBooking,
  payBooking,
} from '@/modules/customer/services/customerService';
import { BookingHistory } from '@/modules/customer/types/customer.types';
import { useAuth } from '@/shared/context/AuthContext';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Chuyển khoản / QR',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPay',
  CASH: 'Thanh toán trực tiếp',
};

export default function BookingHistoryPage() {
  const [bookings, setBookings] = useState<BookingHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingBooking, setPayingBooking] = useState<BookingHistory | null>(null);
  const [payingSubmitting, setPayingSubmitting] = useState(false);
  const [messageBox, setMessageBox] = useState({
    isOpen: false,
    message: '',
    isSuccess: true,
  });

  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading || !user) return;

    let cancelled = false;
    getBookingHistory(user.userId)
      .then((data) => {
        if (!cancelled) setBookings(data || []);
      })
      .catch((err) => console.error('Lỗi lấy lịch sử:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, isLoading]);

  const handleCancelBooking = async (bookingId: number) => {
    try {
      const successMsg = await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === bookingId
            ? {
                ...b,
                status: 2,
                paymentStatus: b.paymentStatus === 1 ? 2 : b.paymentStatus,
              }
            : b
        )
      );
      setMessageBox({ isOpen: true, message: successMsg, isSuccess: true });
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Không thể hủy lịch!';
      setMessageBox({ isOpen: true, message: errMsg, isSuccess: false });
    }
  };

  const handleConfirmPayment = async (method: OnlinePaymentMethod) => {
    if (!payingBooking) return;
    setPayingSubmitting(true);
    try {
      const res = await payBooking(payingBooking.bookingId, method);
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === payingBooking.bookingId
            ? {
                ...b,
                paymentMethod: res.paymentMethod,
                paymentStatus: res.paymentStatus,
                transactionCode: res.transactionCode,
                paidAt: res.paidAt,
              }
            : b
        )
      );
      setPayingBooking(null);
      setMessageBox({ isOpen: true, message: res.message, isSuccess: true });
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Thanh toán thất bại!';
      setPayingBooking(null);
      setMessageBox({ isOpen: true, message: errMsg, isSuccess: false });
    } finally {
      setPayingSubmitting(false);
    }
  };

  const renderStatus = (status: number) => {
    switch (status) {
      case 0:
        return (
          <span className="bg-yellow-500/20 text-yellow-500 border border-yellow-500/50 px-3 py-1 rounded-full text-sm font-bold">
            ⏳ Chờ xác nhận
          </span>
        );
      case 1:
        return (
          <span className="bg-green-500/20 text-green-400 border border-green-500/50 px-3 py-1 rounded-full text-sm font-bold">
            ✅ Đã xác nhận
          </span>
        );
      case 2:
        return (
          <span className="bg-red-500/20 text-red-400 border border-red-500/50 px-3 py-1 rounded-full text-sm font-bold">
            ❌ Đã hủy
          </span>
        );
      default:
        return (
          <span className="bg-gray-500/20 text-gray-400 border border-gray-500/50 px-3 py-1 rounded-full text-sm font-bold">
            Không rõ
          </span>
        );
    }
  };

  const renderPaymentBadge = (paymentStatus?: number, paymentMethod?: string) => {
    const methodName = PAYMENT_METHOD_LABELS[paymentMethod || 'CASH'] || 'Thanh toán trực tiếp';
    if (paymentStatus === 1) {
      return (
        <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 px-3 py-1 rounded-full text-xs font-semibold">
          💳 Đã thanh toán ({methodName})
        </span>
      );
    }
    if (paymentStatus === 2) {
      return (
        <span className="bg-amber-500/15 text-amber-400 border border-amber-500/40 px-3 py-1 rounded-full text-xs font-semibold">
          ↩️ Đã hoàn tiền
        </span>
      );
    }
    return (
      <span className="bg-gray-500/15 text-gray-300 border border-gray-500/40 px-3 py-1 rounded-full text-xs font-semibold">
        ⏳ Chưa thanh toán ({methodName})
      </span>
    );
  };

  if (isLoading || (user && loading)) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-500 font-bold text-xl">
        Đang tải dữ liệu...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0b0b0f] py-16 px-4">
        <div className="max-w-xl mx-auto bg-[#1c1c24] border border-[#2d2d3a] rounded-3xl p-10 text-center">
          <p className="text-gray-300 text-lg mb-6">
            Vui lòng đăng nhập để xem lịch sử đặt lịch và thanh toán.
          </p>
          <Link href="/login">
            <button className="bg-red-600 hover:bg-red-500 text-white font-bold py-3 px-8 rounded-xl transition-all">
              Đăng nhập ngay
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0b0f] py-12 px-4">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl md:text-4xl font-black text-white mb-8 border-l-4 border-red-600 pl-4">
          LỊCH SỬ THUÊ ĐỒNG HÀNH
        </h1>

        {bookings.length === 0 ? (
          <div className="bg-[#1c1c24] border border-[#2d2d3a] rounded-3xl p-12 text-center">
            <p className="text-gray-400 text-lg mb-6">Bạn chưa có lịch đặt nào.</p>
            <Link href="/">
              <button className="bg-red-600 hover:bg-red-500 text-white font-bold py-3 px-8 rounded-xl transition-all">
                Tìm người đồng hành ngay
              </button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-6">
            {bookings.map((booking) => {
              const canPay = booking.status !== 2 && booking.paymentStatus !== 1;
              return (
                <div
                  key={booking.bookingId}
                  className="bg-[#1c1c24] border border-[#2d2d3a] hover:border-red-500/50 transition-colors rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-lg"
                >
                  <div className="flex gap-5 items-center w-full md:w-auto">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(booking.companionName)}&background=random`}
                      alt="avatar"
                      className="w-16 h-16 rounded-xl object-cover border border-[#333342]"
                    />
                    <div>
                      <h3 className="text-xl font-bold text-white">{booking.companionName}</h3>
                      <p className="text-gray-400 text-sm mt-1">Mã đơn: #{booking.bookingId}</p>
                      {booking.transactionCode && (
                        <p className="text-xs text-emerald-400 mt-0.5">
                          Mã giao dịch: {booking.transactionCode}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 bg-[#111116] p-4 rounded-xl border border-[#252530] w-full md:w-auto">
                    <div className="grid grid-cols-2 gap-4 text-sm text-gray-300">
                      <div>
                        <span className="text-gray-500">Ngày:</span> <br />
                        <strong>{booking.bookingDate}</strong>
                      </div>
                      <div>
                        <span className="text-gray-500">Giờ bắt đầu:</span> <br />
                        <strong>{booking.startTime.substring(0, 5)}</strong> ({booking.durationHours} giờ)
                      </div>
                      <div className="col-span-2 truncate">
                        <span className="text-gray-500">Địa điểm:</span> <br />
                        {booking.location}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col justify-between items-center md:items-end w-full md:w-56 gap-2.5 flex-wrap">
                    <div className="text-2xl font-black text-white">
                      {booking.totalPrice.toLocaleString('vi-VN')} đ
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      {renderStatus(booking.status)}
                      {renderPaymentBadge(booking.paymentStatus, booking.paymentMethod)}
                    </div>

                    <div className="flex gap-2 mt-1">
                      {canPay && (
                        <button
                          type="button"
                          onClick={() => setPayingBooking(booking)}
                          className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 rounded-lg transition-all"
                        >
                          💳 Thanh toán ngay
                        </button>
                      )}

                      {booking.status === 0 && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(booking.bookingId)}
                          className="text-xs font-semibold text-red-400 hover:text-white bg-red-500/10 hover:bg-red-600 border border-red-500/30 px-3 py-1.5 rounded-lg transition-all"
                        >
                          Hủy lịch
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <PaymentModal
        isOpen={Boolean(payingBooking)}
        title={payingBooking ? `Thanh toán đơn #${payingBooking.bookingId}` : 'Thanh toán'}
        subtitle={
          payingBooking
            ? `${payingBooking.companionName} • ${payingBooking.bookingDate} lúc ${payingBooking.startTime.slice(0, 5)}`
            : undefined
        }
        amount={payingBooking?.totalPrice ?? 0}
        processing={payingSubmitting}
        onConfirmPaid={handleConfirmPayment}
        onClose={() => setPayingBooking(null)}
      />

      <MessageBox
        isOpen={messageBox.isOpen}
        message={messageBox.message}
        isSuccess={messageBox.isSuccess}
        onClose={() => setMessageBox({ ...messageBox, isOpen: false })}
      />
    </div>
  );
}
