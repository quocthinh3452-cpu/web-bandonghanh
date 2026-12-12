'use client';

import Link from 'next/link';
import { useAuth } from '@/shared/context/AuthContext';

export default function CompanionAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <div className="p-8 text-gray-300 font-medium">
        Đang kiểm tra tài khoản người đồng hành...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-8 max-w-xl">
        <div className="rounded-2xl border border-red-500/30 bg-[#1c1c24] p-6 space-y-4">
          <h2 className="text-xl font-bold text-white">Chưa đăng nhập</h2>
          <p className="text-gray-400 text-sm">
            Bạn cần đăng nhập tài khoản Người đồng hành (COMPANION) để quản lý lịch đặt và hồ sơ.
          </p>
          <div className="flex gap-3">
            <Link
              href="/login"
              className="bg-red-600 hover:bg-red-500 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all"
            >
              Đăng nhập ngay
            </Link>
            <Link
              href="/"
              className="bg-[#252530] hover:bg-[#333342] text-gray-300 font-semibold px-5 py-2.5 rounded-xl text-sm transition-all"
            >
              Về trang khách
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role?.toUpperCase() !== 'COMPANION') {
    return (
      <div className="p-8 max-w-xl">
        <div className="rounded-2xl border border-amber-500/40 bg-[#1c1c24] p-6 space-y-4">
          <h2 className="text-xl font-bold text-amber-400">
            Sai loại tài khoản
          </h2>
          <p className="text-gray-300 text-sm leading-relaxed">
            Bạn đang đăng nhập bằng tài khoản Khách hàng (<strong>{user.email}</strong>).
            Vui lòng đăng xuất và đăng nhập lại bằng tài khoản <strong>Người đồng hành (COMPANION)</strong>.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={logout}
              className="bg-red-600 hover:bg-red-500 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all"
            >
              Đăng xuất &amp; Đổi tài khoản
            </button>
            <Link
              href="/"
              className="bg-[#252530] hover:bg-[#333342] text-gray-300 font-semibold px-5 py-2.5 rounded-xl text-sm transition-all"
            >
              Về trang khách
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
