import BookingStatusBadge from '@/shared/components/BookingStatusBadge';
import { BookingRequest } from '../types/companion.types';

interface Props {
  booking: BookingRequest;
  onConfirm: (id: number) => void;
  onReject: (id: number) => void;
  disabled?: boolean;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Chuyển khoản / QR',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPay',
  CASH: 'Thanh toán trực tiếp',
};

function renderPaymentBadge(paymentStatus?: number, paymentMethod?: string) {
  const methodLabel = PAYMENT_METHOD_LABELS[paymentMethod || 'CASH'] || 'Thanh toán trực tiếp';
  if (paymentStatus === 1) {
    return (
      <span className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-xs font-semibold">
        💳 Đã thanh toán ({methodLabel})
      </span>
    );
  }
  if (paymentStatus === 2) {
    return (
      <span className="inline-flex items-center gap-1 bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded-full text-xs font-semibold">
        ↩️ Đã hoàn tiền
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 bg-gray-500/15 text-gray-300 border border-gray-500/30 px-2.5 py-0.5 rounded-full text-xs font-semibold">
      💵 Chưa thanh toán ({methodLabel})
    </span>
  );
}

export default function BookingRequestCard({ booking, onConfirm, onReject, disabled }: Props) {
  const displayName = booking.customerName || 'Khách hàng';
  const displayTime = booking.startTime ? booking.startTime.substring(0, 5) : '--:--';
  const displayPrice = Number(booking.totalPrice ?? 0).toLocaleString('vi-VN');

  return (
    <div className="bg-[#1c1c24] border border-[#2d2d3a] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-lg hover:border-red-500/30 transition-colors">

      {/* Thông tin khách hàng */}
      <div className="flex gap-4 items-center">
        <img
          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random`}
          alt="avatar"
          className="w-14 h-14 rounded-xl object-cover border border-[#333342]"
        />
        <div>
          <h3 className="text-lg font-bold text-white">{displayName}</h3>
          <p className="text-gray-400 text-sm">Mã đơn: #{booking.bookingId}</p>
          {booking.transactionCode && (
            <p className="text-xs text-emerald-400 mt-0.5">Mã GD: {booking.transactionCode}</p>
          )}
        </div>
      </div>

      {/* Chi tiết lịch */}
      <div className="flex-1 bg-[#111116] p-4 rounded-xl border border-[#252530] w-full md:w-auto">
        <div className="grid grid-cols-2 gap-3 text-sm text-gray-300">
          <div>
            <span className="text-gray-500">Ngày:</span> <br />
            <strong>{booking.bookingDate}</strong>
          </div>
          <div>
            <span className="text-gray-500">Giờ:</span> <br />
            <strong>{displayTime}</strong> ({booking.durationHours}h)
          </div>
          <div className="col-span-2 truncate">
            <span className="text-gray-500">Địa điểm:</span> <br />
            {booking.location || 'Chưa cập nhật'}
          </div>
        </div>
      </div>

      {/* Giá & Hành động */}
      <div className="flex flex-col items-end gap-2.5 w-full md:w-auto">
        <div className="text-xl font-black text-white">
          {displayPrice} đ
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <BookingStatusBadge status={booking.status} />
          {renderPaymentBadge(booking.paymentStatus, booking.paymentMethod)}
        </div>

        {booking.status === 0 && (
          <div className="flex gap-3 mt-1">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onConfirm(booking.bookingId)}
              className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl transition-all shadow-[0_0_10px_rgba(34,197,94,0.2)] hover:shadow-[0_0_15px_rgba(34,197,94,0.4)]"
            >
              ✅ Xác nhận
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onReject(booking.bookingId)}
              className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl transition-all shadow-[0_0_10px_rgba(239,68,68,0.2)] hover:shadow-[0_0_15px_rgba(239,68,68,0.4)]"
            >
              ❌ Từ chối
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
