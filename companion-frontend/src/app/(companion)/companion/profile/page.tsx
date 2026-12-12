'use client';

import { useEffect, useState, useRef } from 'react';
import type {
  CompanionProfile,
  AvailableSlot,
} from '@/modules/companion/types/companion.types';
import ScheduleManager from '@/modules/companion/components/ScheduleManager';
import {
  getCompanionProfile,
  updateCompanionProfile,
  uploadCompanionAvatar,
  getAvailableSlots,
  updateAvailableSlots,
} from '@/modules/companion/services/companionService';
import { useAuth } from '@/shared/context/AuthContext';
import { API_BASE_URL } from '@/shared/lib/apiClient';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const PRESET_LOCATIONS = ['Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng'];

function resolveAvatarSrc(avatarUrl: string) {
  if (!avatarUrl) return '';
  if (avatarUrl.startsWith('/uploads/')) {
    return `${API_BASE_URL}${avatarUrl}`;
  }
  return avatarUrl;
}

export default function CompanionProfilePage() {
  const { user, isLoading: authLoading } = useAuth();

  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    gender: '0',
    age: '22',
    location: 'Hồ Chí Minh',
    customLocation: '',
    pricePerHour: '',
    description: '',
    avatarUrl: '',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingSlots, setSavingSlots] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const companionId = user?.role?.toUpperCase() === 'COMPANION' ? user.userId : undefined;

  // Thu hồi object URL tạm khi thay đổi file xem trước
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Tải hồ sơ và lịch rảnh
  useEffect(() => {
    if (authLoading || !companionId) return;

    let cancelled = false;

    const loadData = async () => {
      try {
        const [profileData, slotsData] = await Promise.all([
          getCompanionProfile(companionId),
          getAvailableSlots(companionId),
        ]);

        if (cancelled) return;

        const rawLocation = profileData.location || 'Hồ Chí Minh';
        const isPreset = PRESET_LOCATIONS.includes(rawLocation);

        setForm({
          fullName: profileData.fullName || '',
          email: profileData.email || user?.email || '',
          phone: profileData.phone || '',
          gender: String(profileData.gender ?? 0),
          age: String(profileData.age ?? 22),
          location: isPreset ? rawLocation : '__OTHER__',
          customLocation: isPreset ? '' : rawLocation,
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
  }, [companionId, authLoading, user?.email]);

  // Cập nhật dữ liệu form
  const handleChange = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
    setMessage('');
    setError('');
  };

  // Chọn tệp ảnh đại diện
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setMessage('');
    setError('');

    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      setError('Chỉ hỗ trợ tệp ảnh JPG, PNG, WEBP hoặc GIF.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setError('Ảnh đại diện không được vượt quá 5MB.');
      e.target.value = '';
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  // Lưu hồ sơ cá nhân (tải ảnh lên trước nếu có chọn file mới)
  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!companionId) {
      setError('Không tìm thấy tài khoản người đồng hành.');
      return;
    }

    const price = Number(form.pricePerHour);
    const age = Number(form.age);
    const gender = Number(form.gender);
    const effectiveLocation =
      form.location === '__OTHER__' ? form.customLocation.trim() : form.location.trim();

    if (!form.fullName.trim()) {
      setError('Vui lòng nhập tên hiển thị.');
      return;
    }

    if (form.phone.trim() && !/^[0-9+\-\s]{8,15}$/.test(form.phone.trim())) {
      setError('Số điện thoại không hợp lệ (8-15 chữ số).');
      return;
    }

    if (!Number.isInteger(age) || age < 18 || age > 100) {
      setError('Tuổi phải nằm trong khoảng 18 đến 100.');
      return;
    }

    if (!effectiveLocation) {
      setError('Vui lòng chọn hoặc nhập khu vực.');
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
      let avatarUrlToSave = form.avatarUrl.trim();

      if (selectedFile) {
        const uploadRes = await uploadCompanionAvatar(companionId, selectedFile);
        avatarUrlToSave = uploadRes.avatarUrl;
        setForm((prev) => ({ ...prev, avatarUrl: avatarUrlToSave }));
        setSelectedFile(null);
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
          setPreviewUrl('');
        }
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }

      const data: Partial<CompanionProfile> = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        gender,
        age,
        location: effectiveLocation,
        pricePerHour: price,
        description: form.description.trim(),
        avatarUrl: avatarUrlToSave,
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

  if (loading) {
    return (
      <div className="p-8 text-red-500 font-bold">
        Đang tải thông tin...
      </div>
    );
  }

  const displayedAvatar = previewUrl || resolveAvatarSrc(form.avatarUrl);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white">
          👤 Hồ sơ của tôi
        </h1>

        <p className="text-gray-400 mt-1">
          Chỉnh sửa thông tin cá nhân, giới tính, khu vực, ảnh đại diện, giá và lịch rảnh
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

          <div className="flex flex-wrap items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-[#252530] border border-[#333342] overflow-hidden flex items-center justify-center shrink-0">
              {displayedAvatar ? (
                <img
                  src={displayedAvatar}
                  alt="Ảnh đại diện"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-3xl">👤</span>
              )}
            </div>

            <div className="flex-1 min-w-[200px]">
              <p className="text-white font-semibold">Ảnh đại diện</p>
              <p className="text-gray-400 text-xs mt-0.5 mb-2">
                {selectedFile
                  ? `Đã chọn tệp: ${selectedFile.name}`
                  : 'Chọn tệp ảnh từ thiết bị (JPG, PNG, WEBP, GIF - tối đa 5MB)'}
              </p>

              <input
                ref={fileInputRef}
                id="avatar-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
              <label
                htmlFor="avatar-file-input"
                className="inline-flex items-center gap-2 cursor-pointer bg-[#252530] hover:bg-[#333342] text-gray-200 border border-[#444454] px-4 py-2 rounded-xl text-sm font-semibold transition-all"
              >
                📁 Chọn tệp ảnh
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Email tài khoản
              </label>
              <input
                type="email"
                value={form.email}
                disabled
                className="w-full bg-[#181820] text-gray-400 border border-[#2d2d3a] p-3 rounded-xl outline-none cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Số điện thoại
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="0901234567"
                className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Tên hiển thị
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => handleChange('fullName', e.target.value)}
              required
              className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Giới tính
              </label>
              <select
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
                className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
              >
                <option value="0">👩 Nữ</option>
                <option value="1">👨 Nam</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Tuổi
              </label>
              <input
                type="number"
                min="18"
                max="100"
                value={form.age}
                onChange={(e) => handleChange('age', e.target.value)}
                required
                className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Khu vực
              </label>
              <select
                value={form.location}
                onChange={(e) => handleChange('location', e.target.value)}
                className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
              >
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
                <option value="__OTHER__">Khu vực khác...</option>
              </select>
            </div>
          </div>

          {form.location === '__OTHER__' && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Nhập tên khu vực / tỉnh thành
              </label>
              <input
                type="text"
                value={form.customLocation}
                onChange={(e) => handleChange('customLocation', e.target.value)}
                placeholder="VD: Cần Thơ, Hải Phòng..."
                required
                className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Giá mỗi giờ (VNĐ)
            </label>
            <input
              type="number"
              min="1"
              value={form.pricePerHour}
              onChange={(e) => handleChange('pricePerHour', e.target.value)}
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
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Giới thiệu về bản thân và dịch vụ của bạn..."
              className="w-full bg-[#252530] text-gray-200 border border-[#333342] p-3 rounded-xl outline-none focus:border-red-500 resize-none"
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
          key={JSON.stringify(slots)}
          slots={slots}
          onSave={handleSaveSlots}
          saving={savingSlots}
        />
      </div>
    </div>
  );
}
