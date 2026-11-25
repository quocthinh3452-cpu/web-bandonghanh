
'use client';

import { useState, useEffect } from 'react';
import type { BookingRequest } from '@/modules/companion/types/companion.types';
import BookingRequestCard from '@/modules/companion/components/BookingRequestCard';
import { useAuth } from '@/shared/context/AuthContext';
import { apiClient } from '@/shared/lib/apiClient';

export default function CompanionBookingsPage() {
  const { user, isLoading: authLoading } = useAuth();

  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const companionId = user?.userId;

  // Tải danh sách lịch đặt
  useEffect(() => {
    if (authLoading) return;

    if (!companionId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadBookings = async () => {
      try {
        setError('');

        const data = await apiClient.get<BookingRequest[]>(
          `/api/v1/companions/${companionId}/bookings`
        );

        if (!cancelled) {
          setBookings(data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải danh sách lịch đặt.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadBookings();

    return () => {
      cancelled = true;
    };
  }, [companionId, authLoading]);

  // Xác nhận đơn đặt
  const handleConfirm = async (bookingId: number) => {
    setActionLoading(bookingId);
    setError('');
    setMessage('');

    try {
      await apiClient.put(
        `/api/v1/companions/bookings/${bookingId}/confirm`
      );

      setBookings((prev) =>
        prev.map((booking) =>
          booking.bookingId === bookingId
            ? { ...booking, status: 1 }
            : booking
        )
      );

      setMessage('Đã xác nhận đơn đặt lịch thành công!');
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
      await apiClient.put(
        `/api/v1/companions/bookings/${bookingId}/reject`
      );

      setBookings((prev) =>
        prev.map((booking) =>
          booking.bookingId === bookingId
            ? { ...booking, status: 2 }
            : booking
        )
      );

      setMessage('Đã từ chối đơn đặt lịch!');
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
        Đang tải danh sách lịch đặt...
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white">
          📋 Quản lý lịch đặt
        </h1>

        <p className="text-gray-400 mt-1">
          Duyệt hoặc từ chối các đơn đặt lịch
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

      {bookings.length === 0 ? (
        <div className="bg-[#1c1c24] border border-dashed border-[#2d2d3a] rounded-2xl p-12 text-center">
          <span className="text-4xl block mb-3">📭</span>

          <p className="text-gray-400">
            Chưa có đơn đặt lịch nào.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <div
              key={booking.bookingId}
              className="relative"
            >
              <BookingRequestCard
                booking={booking}
                onConfirm={handleConfirm}
                onReject={handleReject}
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
