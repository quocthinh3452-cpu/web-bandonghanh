'use client';

import { useState, useEffect } from 'react';
import MessageBox from '@/shared/components/MessageBox';
import PaymentModal, { OnlinePaymentMethod } from '@/modules/customer/components/PaymentModal';
import { createBooking, getBookedSlots } from '@/modules/customer/services/customerService';
import { CompanionAvailableSlot } from '@/modules/customer/types/customer.types';
import { useAuth } from '@/shared/context/AuthContext';
import { useRouter } from 'next/navigation';

interface Props {
  companionId: number;
  companionName?: string;
  pricePerHour: number;
  availableSlots?: CompanionAvailableSlot[];
}

type PaymentMethodOption = OnlinePaymentMethod | 'CASH';

const DAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}

function getLocalTodayString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function BookingForm({
  companionId,
  companionName,
  pricePerHour,
  availableSlots = [],
}: Props) {
  const [form, setForm] = useState({
    date: '',
    time: '',
    hours: 1,
    location: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>('BANK_TRANSFER');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [messageBox, setMessageBox] = useState({
    isOpen: false,
    message: '',
    isSuccess: true,
  });

  const todayStr = getLocalTodayString();

  // Tự động gọi API lấy các khung giờ đã bận mỗi khi đổi ngày hẹn
  useEffect(() => {
    if (!companionId || !form.date) {
      return;
    }

    let cancelled = false;
    getBookedSlots(companionId, form.date)
      .then((slots) => {
        if (!cancelled) setBookedSlots(slots);
      })
      .catch(() => {
        if (!cancelled) setBookedSlots([]);
      });

    return () => {
      cancelled = true;
    };
  }, [companionId, form.date]);

  const { user } = useAuth();
  const router = useRouter();

  const isPastDate = Boolean(form.date && form.date < todayStr);
  const isPastTimeToday = (() => {
    if (!form.date || !form.time || form.date !== todayStr) return false;
    const chosenDateTime = new Date(`${form.date}T${form.time}:00`);
    return chosenDateTime.getTime() <= nowMs;
  })();

  const selectedDayOfWeek = form.date ? new Date(`${form.date}T00:00:00`).getDay() : null;
  const hasScheduleConfigured = availableSlots.length > 0;
  const matchingSlot =
    selectedDayOfWeek !== null && hasScheduleConfigured
      ? availableSlots.find((s) => s.dayOfWeek === selectedDayOfWeek) || null
      : null;
  const isDayUnavailable = Boolean(form.date && !isPastDate && hasScheduleConfigured && !matchingSlot);

  const isTimeOutsideSlot = (() => {
    if (!matchingSlot || !form.time || !form.hours || form.hours < 1) return false;
    const reqStart = toMinutes(form.time);
    const reqEnd = reqStart + form.hours * 60;
    const slotStart = toMinutes(matchingSlot.startTime);
    const slotEnd = toMinutes(matchingSlot.endTime);
    return reqStart < slotStart || reqEnd > slotEnd;
  })();

  const submitBooking = async (chosenMethod: PaymentMethodOption, paidNow: boolean) => {
    if (!user) {
      router.push('/login');
      return;
    }

    setSubmitting(true);
    try {
      const successMsg = await createBooking({
        companionId,
        customerId: user.userId,
        bookingDate: form.date,
        startTime: form.time + ':00',
        durationHours: form.hours,
        location: form.location,
        totalPrice: pricePerHour * form.hours,
        paymentMethod: chosenMethod,
        paidNow,
      });

      setShowPaymentModal(false);
      setMessageBox({
        isOpen: true,
        message: successMsg,
        isSuccess: true,
      });

      // Cập nhật lại danh sách khung giờ bận ngay sau khi đặt thành công
      const updatedSlots = await getBookedSlots(companionId, form.date);
      setBookedSlots(updatedSlots);

      // Reset giờ và địa điểm sau khi đặt xong
      setForm((prev) => ({ ...prev, time: '', location: '' }));
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Có lỗi xảy ra khi đặt lịch!';
      setShowPaymentModal(false);
      setMessageBox({
        isOpen: true,
        message: errMsg,
        isSuccess: false,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Kiểm tra dữ liệu trước khi đặt lịch / mở modal thanh toán
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.date || !form.time || !form.location.trim()) {
      setMessageBox({
        isOpen: true,
        message: 'Vui lòng điền đầy đủ ngày, giờ và địa điểm!',
        isSuccess: false,
      });
      return;
    }

    if (isPastDate) {
      setMessageBox({
        isOpen: true,
        message: 'Không thể đặt lịch cho ngày đã qua!',
        isSuccess: false,
      });
      return;
    }

    if (isPastTimeToday) {
      setMessageBox({
        isOpen: true,
        message: 'Không thể đặt lịch cho khung giờ đã qua!',
        isSuccess: false,
      });
      return;
    }

    if (isDayUnavailable && selectedDayOfWeek !== null) {
      setMessageBox({
        isOpen: true,
        message: `Người đồng hành không nhận lịch vào ${DAY_NAMES[selectedDayOfWeek]}. Vui lòng chọn ngày khác!`,
        isSuccess: false,
      });
      return;
    }

    if (matchingSlot && isTimeOutsideSlot) {
      setMessageBox({
        isOpen: true,
        message: `Khung giờ đặt phải nằm trong lịch rảnh (${matchingSlot.startTime.slice(0, 5)} - ${matchingSlot.endTime.slice(0, 5)})!`,
        isSuccess: false,
      });
      return;
    }

    if (!user) {
      router.push('/login');
      return;
    }

    if (paymentMethod === 'CASH') {
      await submitBooking('CASH', false);
      return;
    }

    setShowPaymentModal(true);
  };

  const totalAmount = pricePerHour * form.hours;

  return (
    <>
      <div className="bg-white rounded-3xl p-6 shadow-xl border border-gray-100 sticky top-10 text-gray-900">
        <div className="text-2xl font-bold text-gray-900 mb-1">
          {pricePerHour.toLocaleString('vi-VN')} đ{' '}
          <span className="text-base font-normal text-gray-500">/ giờ</span>
        </div>
        <hr className="my-6 border-gray-100" />

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ngày hẹn</label>
            <input
              type="date"
              min={todayStr}
              value={form.date}
              className="w-full border border-gray-300 p-3 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
              onChange={(e) => {
                const nextDate = e.target.value;
                setNowMs(Date.now());
                setForm({ ...form, date: nextDate });
                if (!nextDate) setBookedSlots([]);
              }}
            />

            {/* Hiển thị lịch rảnh và khung giờ đã bận trong ngày */}
            {form.date && (
              <div className="mt-2 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs space-y-2">
                {isPastDate ? (
                  <span className="text-red-600 font-semibold block">
                    ❌ Ngày {form.date} đã qua. Vui lòng chọn từ hôm nay ({todayStr}) trở đi!
                  </span>
                ) : isDayUnavailable && selectedDayOfWeek !== null ? (
                  <span className="text-red-600 font-semibold block">
                    ❌ Người đồng hành nghỉ vào {DAY_NAMES[selectedDayOfWeek]} ({form.date}). Vui lòng chọn ngày khác!
                  </span>
                ) : (
                  <>
                    {matchingSlot && (
                      <div className="text-indigo-700 font-semibold">
                        🕒 Lịch rảnh {DAY_NAMES[selectedDayOfWeek!]}:{' '}
                        {matchingSlot.startTime.slice(0, 5)} - {matchingSlot.endTime.slice(0, 5)}
                      </div>
                    )}

                    {bookedSlots.length === 0 ? (
                      <span className="text-emerald-600 font-semibold block">
                        ✅ Chưa có đơn đặt nào trong ngày {form.date}.
                      </span>
                    ) : (
                      <div>
                        <span className="text-amber-700 font-semibold block mb-1.5">
                          ⚠️ Khung giờ đã có người đặt:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {bookedSlots.map((slot, idx) => (
                            <span
                              key={idx}
                              className="bg-red-100 text-red-700 border border-red-200 px-2 py-0.5 rounded-md font-semibold"
                            >
                              {slot}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Giờ hẹn</label>
              <input
                type="time"
                value={form.time}
                min={matchingSlot ? matchingSlot.startTime.slice(0, 5) : undefined}
                max={matchingSlot ? matchingSlot.endTime.slice(0, 5) : undefined}
                className="w-full border border-gray-300 p-3 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                onChange={(e) => {
                  setNowMs(Date.now());
                  setForm({ ...form, time: e.target.value });
                }}
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Thời lượng (Giờ)</label>
              <input
                type="number"
                min="1"
                max="24"
                value={form.hours}
                className="w-full border border-gray-300 p-3 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                onChange={(e) => setForm({ ...form, hours: Math.max(1, Number(e.target.value) || 1) })}
              />
            </div>
          </div>

          {isPastTimeToday && (
            <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5 font-medium">
              ⚠️ Khung giờ đã qua so với thời điểm hiện tại. Vui lòng chọn giờ ở tương lai!
            </div>
          )}

          {isTimeOutsideSlot && matchingSlot && (
            <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5 font-medium">
              ⚠️ Giờ hẹn + thời lượng vượt quá lịch rảnh ({matchingSlot.startTime.slice(0, 5)} - {matchingSlot.endTime.slice(0, 5)}).
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Địa điểm gặp mặt</label>
            <input
              type="text"
              value={form.location}
              placeholder="Quán cafe, rạp phim..."
              className="w-full border border-gray-300 p-3 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>

          {/* Phương thức thanh toán */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Phương thức thanh toán
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodOption)}
              className="w-full border border-gray-300 p-3 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
            >
              <option value="BANK_TRANSFER">🏦 Chuyển khoản / QR VietQR</option>
              <option value="MOMO">📱 Ví MoMo</option>
              <option value="VNPAY">💳 VNPay QR</option>
              <option value="CASH">💵 Thanh toán trực tiếp khi gặp</option>
            </select>
          </div>

          <div className="bg-gray-50 p-4 rounded-xl mt-6 flex justify-between items-center">
            <span className="font-medium text-gray-600">Tổng tiền tạm tính:</span>
            <span className="text-xl font-bold text-indigo-600">
              {totalAmount.toLocaleString('vi-VN')} đ
            </span>
          </div>

          <button
            type="submit"
            disabled={
              submitting ||
              isPastDate ||
              isPastTimeToday ||
              isDayUnavailable ||
              isTimeOutsideSlot
            }
            className="w-full bg-gradient-to-r from-red-600 to-rose-600 text-white font-bold py-4 rounded-xl shadow-[0_0_15px_rgba(220,38,38,0.3)] hover:shadow-[0_0_20px_rgba(220,38,38,0.6)] hover:scale-[0.98] transition-all mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting
              ? 'Đang xử lý...'
              : paymentMethod === 'CASH'
                ? 'Xác nhận Đặt lịch'
                : 'Đặt lịch & Thanh toán'}
          </button>
        </form>
      </div>

      <PaymentModal
        isOpen={showPaymentModal}
        title="Thanh toán đặt lịch"
        subtitle={
          companionName
            ? `${companionName} • ${form.date} lúc ${form.time} (${form.hours}h)`
            : `${form.date} lúc ${form.time} (${form.hours}h)`
        }
        amount={totalAmount}
        initialMethod={paymentMethod === 'CASH' ? 'BANK_TRANSFER' : paymentMethod}
        processing={submitting}
        allowPayLater
        onConfirmPaid={(method) => submitBooking(method, true)}
        onPayLater={(method) => submitBooking(method, false)}
        onClose={() => setShowPaymentModal(false)}
      />

      <MessageBox
        isOpen={messageBox.isOpen}
        message={messageBox.message}
        isSuccess={messageBox.isSuccess}
        onClose={() => setMessageBox({ ...messageBox, isOpen: false })}
      />
    </>
  );
}
