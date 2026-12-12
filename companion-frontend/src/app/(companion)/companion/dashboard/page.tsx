'use client';

import { useState, useEffect } from 'react';
import { RevenueStats } from '@/modules/companion/types/companion.types';
import { useAuth } from '@/shared/context/AuthContext';
import { getRevenueStats } from '@/modules/companion/services/companionService';

export default function CompanionDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [stats, setStats] = useState<RevenueStats | null>(null);
  const [error, setError] = useState('');

  const companionId = user?.role?.toUpperCase() === 'COMPANION' ? user.userId : undefined;

  useEffect(() => {
    if (authLoading || !companionId) return;

    let cancelled = false;
    getRevenueStats(companionId)
      .then((data) => {
        if (!cancelled) {
          setStats(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Không thể tải thống kê.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [companionId, authLoading]);

  const statCards = [
    { label: 'Tổng doanh thu', value: stats ? `${stats.totalEarnings.toLocaleString('vi-VN')} đ` : '---', color: 'text-green-400', bg: 'bg-green-500/10 border-green-500/20', icon: '💰' },
    { label: 'Đơn hoàn thành', value: stats?.completedBookings ?? '---', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', icon: '✅' },
    { label: 'Chờ xác nhận', value: stats?.pendingBookings ?? '---', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20', icon: '⏳' },
    { label: 'Đã hủy', value: stats?.cancelledBookings ?? '---', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20', icon: '❌' },
  ];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white">📊 Thống kê doanh thu</h1>
        <p className="text-gray-400 mt-1">Tổng quan hoạt động của bạn</p>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, i) => (
          <div key={i} className={`${card.bg} border rounded-2xl p-6`}>
            <div className="text-3xl mb-3">{card.icon}</div>
            <div className={`text-2xl font-black ${card.color}`}>{card.value}</div>
            <div className="text-gray-400 text-sm mt-1">{card.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
