'use client';

import { useState, useEffect, useCallback } from 'react';
import type { BookingRequest } from '@/modules/companion/types/companion.types';
import BookingRequestCard from '@/modules/companion/components/BookingRequestCard';
import { useAuth } from '@/shared/context/AuthContext';
import {
  getBookingRequests,
  confirmBooking,
  rejectBooking,
} from '@/modules/companion/services/companionService';

type FilterTab = 'all' | 'pending' | 'confirmed' | 'cancelled';

export default function CompanionBookingsPage() {
  const { user, isLoading: authLoading } = useAuth();

  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const companionId = user?.role?.toUpperCase() === 'COMPANION' ? user.userId : undefined;

  const refreshBookings = useCallback(async () => {
    if (!companionId) return;
    setRefreshing(true);
    try {
      setError('');
      const data = await getBookingRequests(companionId);
      setBookings(data || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách lịch đặt.'
      );
    } finally {
      setRefreshing(false);
    }
  }, [companionId]);

  useEffect(() => {
    if (authLoading || !companionId) return;

    let cancelled = false;
    getBookingRequests(companionId)
      .then((data) => {
        if (!cancelled) {
          setBookings(data || []);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải danh sách lịch đặt.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, companionId]);

  // Tự động cập nhật khi quay lại tab quản lý lịch
  useEffect(() => {
    if (!companionId) return;
    const handleFocus = () => {
      void refreshBookings();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [companionId, refreshBookings]);

  // Xác nhận đơn đặt
  const handleConfirm = async (bookingId: number) => {
    setActionLoading(bookingId);
    setError('');
    setMessage('');

    try {
      const msg = await confirmBooking(bookingId);
      setBookings((prev) =>
        prev.map((booking) =>
          booking.bookingId === bookingId
            ? { ...booking, status: 1 }
            : booking
        )
      );
      setMessage(typeof msg === 'string' && msg ? msg : 'Đã xác nhận đơn đặt lịch thành công!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể xác nhận đơn đặt lịch.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  // Từ chối đơn đặt
  const handleReject = async (bookingId: number) => {
    setActionLoading(bookingId);
    setError('');
    setMessage('');

    try {
      const msg = await rejectBooking(bookingId);
      setBookings((prev) =>
        prev.map((booking) =>
          booking.bookingId === bookingId
            ? { ...booking, status: 2 }
            : booking
        )
      );
      setMessage(typeof msg === 'string' && msg ? msg : 'Đã từ chối đơn đặt lịch!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể từ chối đơn đặt lịch.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-red-500 font-bold">
        Đang tải danh sách lịch đặt...
      </div>
    );
  }

  const pendingCount = bookings.filter((b) => b.status === 0).length;
  const confirmedCount = bookings.filter((b) => b.status === 1).length;
  const cancelledCount = bookings.filter((b) => b.status === 2).length;

  const filteredBookings = bookings.filter((b) => {
    if (activeTab === 'pending') return b.status === 0;
    if (activeTab === 'confirmed') return b.status === 1;
    if (activeTab === 'cancelled') return b.status === 2;
    return true;
  });

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: 'all', label: 'Tất cả', count: bookings.length },
    { key: 'pending', label: 'Chờ duyệt', count: pendingCount },
    { key: 'confirmed', label: 'Đã nhận', count: confirmedCount },
    { key: 'cancelled', label: 'Đã hủy / Từ chối', count: cancelledCount },
  ];

  return (
    <div className="p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white">
            📋 Quản lý lịch đặt
          </h1>
          <p className="text-gray-400 mt-1">
            Duyệt hoặc từ chối các đơn đặt lịch từ khách hàng
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshBookings()}
          disabled={refreshing}
          className="bg-[#1c1c24] hover:bg-[#252530] border border-[#2d2d3a] text-gray-200 font-semibold px-4 py-2.5 rounded-xl text-sm transition-all disabled:opacity-50"
        >
          {refreshing ? 'Đang làm mới...' : '🔄 Làm mới'}
        </button>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              activeTab === tab.key
                ? 'bg-red-600/20 text-red-400 border-red-500/40'
                : 'bg-[#1c1c24] text-gray-400 border-[#2d2d3a] hover:text-white'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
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

      {filteredBookings.length === 0 ? (
        <div className="bg-[#1c1c24] border border-dashed border-[#2d2d3a] rounded-2xl p-12 text-center">
          <span className="text-4xl block mb-3">📭</span>
          <p className="text-gray-400">
            {bookings.length === 0
              ? 'Chưa có đơn đặt lịch nào.'
              : 'Không có đơn đặt lịch nào trong mục này.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => (
            <div key={booking.bookingId} className="relative">
              <BookingRequestCard
                booking={booking}
                onConfirm={handleConfirm}
                onReject={handleReject}
                disabled={actionLoading === booking.bookingId}
              />

              {actionLoading === booking.bookingId && (
                <div className="mt-2 text-sm text-yellow-400">
                  Đang xử lý đơn đặt...
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
