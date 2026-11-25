
'use client';

import { useEffect, useState } from 'react';
import type {
  CompanionProfile,
  AvailableSlot,
} from '@/modules/companion/types/companion.types';
import ScheduleManager from '@/modules/companion/components/ScheduleManager';
import {
  getCompanionProfile,
  updateCompanionProfile,
  getAvailableSlots,
  updateAvailableSlots,
} from '@/modules/companion/services/companionService';
import { useAuth } from '@/shared/context/AuthContext';

export default function CompanionProfilePage() {
  const { user, isLoading: authLoading } = useAuth();

  const [slots, setSlots] = useState<AvailableSlot[]>([]);

  const [form, setForm] = useState({
    fullName: '',
    pricePerHour: '',
    description: '',
    avatarUrl: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingSlots, setSavingSlots] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const companionId = user?.userId;

  // Tải hồ sơ và lịch rảnh
  useEffect(() => {
    if (authLoading) return;

    if (!companionId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadData = async () => {
      try {
        const [profileData, slotsData] = await Promise.all([
          getCompanionProfile(companionId),
          getAvailableSlots(companionId),
        ]);

        if (cancelled) return;

        setForm({
          fullName: profileData.fullName || '',
          pricePerHour: String(profileData.pricePerHour ?? ''),
          description: profileData.description || '',
          avatarUrl: profileData.avatarUrl || '',
        });

        setSlots(slotsData || []);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải thông tin hồ sơ.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [companionId, authLoading]);

  // Cập nhật dữ liệu form
  const handleChange = (
    field: keyof typeof form,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));

    setMessage('');
    setError('');
  };

  // Lưu hồ sơ cá nhân
  const handleSaveProfile = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!companionId) {
      setError('Không tìm thấy tài khoản người đồng hành.');
      return;
    }

    const price = Number(form.pricePerHour);

    if (!form.fullName.trim()) {
      setError('Vui lòng nhập tên hiển thị.');
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setError('Giá dịch vụ phải lớn hơn 0.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const data: Partial<CompanionProfile> = {
        fullName: form.fullName.trim(),
        pricePerHour: price,
        description: form.description.trim(),
        avatarUrl: form.avatarUrl.trim(),
      };

      await updateCompanionProfile(companionId, data);

      setMessage('Đã cập nhật hồ sơ thành công!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu hồ sơ.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Lưu lịch rảnh
  const handleSaveSlots = async (newSlots: AvailableSlot[]) => {
    if (!companionId) {
      setError('Không tìm thấy tài khoản người đồng hành.');
      return;
    }

    setSavingSlots(true);
    setError('');
    setMessage('');

    try {
      await updateAvailableSlots(companionId, newSlots);

      setSlots(newSlots);
      setMessage('Đã lưu lịch rảnh thành công!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu lịch rảnh.'
      );
    } finally {
      setSavingSlots(false);
    }
  };

  if (authLoading) {
    return (
      <div className="p-8 text-white">
        Đang kiểm tra tài khoản...
      </div>
    );
  }

  if (!companionId) {
    return (
      <div className="p-8 text-red-400">
        Bạn cần đăng nhập tài khoản người đồng hành.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-8 text-red-500 font-bold">
        Đang tải thông tin...
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white">
          👤 Hồ sơ của tôi
        </h1>

        <p className="text-gray-400 mt-1">
          Chỉnh sửa thông tin, giá và lịch rảnh
        </p>
      </div>

      {message && (
        <div className="mb-5 rounded-xl border border-green-500/40 bg-green-500/10 p-4 text-green-400">
          {message}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* THÔNG TIN CÁ NHÂN */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-[#1c1c24] border border-[#2d2d3a] rounded-2xl p-6 space-y-5"
        >
          <h3 className="text-lg font-bold text-white">
            📝 Thông tin cơ bản
          </h3>

          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-[#252530] border border-[#333342] overflow-hidden flex items-center justify-center">
              {form.avatarUrl ? (
                <img
                  src={form.avatarUrl}
                  alt="Ảnh đại diện"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-3xl">👤</span>
              )}
            </div>

            <div>
              <p className="text-white font-semibold">
                Ảnh đại diện
              </p>
              <p className="text-gray-400 text-sm">
                Xem trước ảnh từ URL bên dưới
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Tên hiển thị
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) =>
                handleChange('fullName', e.target.value)
              }
              required
              className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Giá mỗi giờ (VNĐ)
            </label>
            <input
              type="number"
              min="1"
              value={form.pricePerHour}
              onChange={(e) =>
                handleChange('pricePerHour', e.target.value)
              }
              required
              className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Mô tả bản thân
            </label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) =>
                handleChange('description', e.target.value)
              }
              placeholder="Giới thiệu về bản thân và dịch vụ của bạn..."
              className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">
              URL ảnh đại diện
            </label>
            <input
              type="url"
              value={form.avatarUrl}
              onChange={(e) =>
                handleChange('avatarUrl', e.target.value)
              }
              placeholder="https://example.com/avatar.jpg"
              className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl transition-all"
          >
            {saving ? 'Đang lưu...' : 'Lưu thông tin'}
          </button>
        </form>

        {/* LỊCH RẢNH */}
        <ScheduleManager
          slots={slots}
          onSave={handleSaveSlots}
          saving={savingSlots}
        />
      </div>
    </div>
  );
}
