'use client';

import { useState } from 'react';
import type { AvailableSlot } from '../types/companion.types';

interface Props {
  slots: AvailableSlot[];
  onSave: (slots: AvailableSlot[]) => Promise<void>;
  saving: boolean;
}

const DAYS = [
  'Chủ nhật',
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
];

function normalizeTime(value: string): string {
  return value ? value.slice(0, 5) : '';
}

export default function ScheduleManager({
  slots,
  onSave,
  saving,
}: Props) {
  const [localSlots, setLocalSlots] = useState<AvailableSlot[]>(() =>
    (slots || []).map((slot) => ({
      ...slot,
      startTime: normalizeTime(slot.startTime),
      endTime: normalizeTime(slot.endTime),
    }))
  );
  const [validationError, setValidationError] = useState('');

  // Bật hoặc tắt ngày rảnh
  const toggleDay = (dayIndex: number) => {
    setValidationError('');
    setLocalSlots((prev) => {
      const exists = prev.some((slot) => slot.dayOfWeek === dayIndex);

      if (exists) {
        return prev.filter((slot) => slot.dayOfWeek !== dayIndex);
      }

      return [
        ...prev,
        {
          dayOfWeek: dayIndex,
          startTime: '08:00',
          endTime: '22:00',
        },
      ].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
    });
  };

  // Thay đổi giờ bắt đầu hoặc kết thúc
  const updateSlot = (
    dayIndex: number,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    setValidationError('');
    setLocalSlots((prev) =>
      prev.map((slot) =>
        slot.dayOfWeek === dayIndex
          ? { ...slot, [field]: normalizeTime(value) }
          : slot
      )
    );
  };

  // Kiểm tra và lưu lịch
  const handleSave = async () => {
    setValidationError('');
    const normalized = localSlots.map((slot) => ({
      ...slot,
      startTime: normalizeTime(slot.startTime),
      endTime: normalizeTime(slot.endTime),
    }));

    for (const slot of normalized) {
      if (!slot.startTime || !slot.endTime || slot.startTime >= slot.endTime) {
        setValidationError(`Khung giờ của ${DAYS[slot.dayOfWeek]} không hợp lệ (giờ kết thúc phải sau giờ bắt đầu).`);
        return;
      }
    }

    await onSave(normalized);
  };

  return (
    <div className="bg-[#1c1c24] border border-[#2d2d3a] rounded-2xl p-6 space-y-5">
      <div>
        <h3 className="text-lg font-bold text-white">
          📅 Lịch rảnh của tôi
        </h3>
        <p className="text-gray-400 text-sm mt-1">
          Chọn những ngày và khung giờ bạn có thể nhận lịch. Khách hàng chỉ có thể đặt trong các ngày và khung giờ đã chọn (nếu bỏ chọn tất cả, khách có thể đặt mọi ngày còn trống).
        </p>
      </div>

      {validationError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
          {validationError}
        </div>
      )}

      <div className="space-y-4">
        {DAYS.map((day, index) => {
          const slot = localSlots.find((item) => item.dayOfWeek === index);
          const checked = Boolean(slot);

          return (
            <div
              key={index}
              className="rounded-xl border border-[#333342] bg-[#252530] p-4"
            >
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={saving}
                  onChange={() => toggleDay(index)}
                  className="w-4 h-4 accent-red-500"
                />

                <span className="text-white font-semibold">{day}</span>

                <span className={`ml-auto text-sm ${checked ? 'text-emerald-400' : 'text-gray-400'}`}>
                  {checked ? 'Có thể nhận lịch' : 'Nghỉ'}
                </span>
              </label>

              {slot && (
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Giờ bắt đầu
                    </label>
                    <input
                      type="time"
                      value={normalizeTime(slot.startTime)}
                      disabled={saving}
                      onChange={(e) =>
                        updateSlot(index, 'startTime', e.target.value)
                      }
                      className="w-full bg-[#1c1c24] text-white border border-[#444454] p-2 rounded-lg outline-none focus:border-red-500 disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Giờ kết thúc
                    </label>
                    <input
                      type="time"
                      value={normalizeTime(slot.endTime)}
                      disabled={saving}
                      onChange={(e) =>
                        updateSlot(index, 'endTime', e.target.value)
                      }
                      className="w-full bg-[#1c1c24] text-white border border-[#444454] p-2 rounded-lg outline-none focus:border-red-500 disabled:opacity-50"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3.5 rounded-xl transition-all"
      >
        {saving ? 'Đang lưu lịch rảnh...' : 'Lưu lịch rảnh'}
      </button>
    </div>
  );
}
