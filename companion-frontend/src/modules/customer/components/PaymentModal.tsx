'use client';

import { useState } from 'react';

export type OnlinePaymentMethod = 'BANK_TRANSFER' | 'MOMO' | 'VNPAY';

interface Props {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  amount: number;
  initialMethod?: OnlinePaymentMethod;
  processing?: boolean;
  allowPayLater?: boolean;
  onConfirmPaid: (method: OnlinePaymentMethod) => Promise<void> | void;
  onPayLater?: (method: OnlinePaymentMethod) => Promise<void> | void;
  onClose: () => void;
}

const METHODS: {
  id: OnlinePaymentMethod;
  label: string;
  icon: string;
  accountTitle: string;
  accountNumber: string;
  accountOwner: string;
}[] = [
  {
    id: 'BANK_TRANSFER',
    label: 'Chuyển khoản / QR',
    icon: '🏦',
    accountTitle: 'Ngân hàng Vietcombank (VietQR)',
    accountNumber: '1029 8888 6868',
    accountOwner: 'CONG TY T-COMPANION',
  },
  {
    id: 'MOMO',
    label: 'Ví MoMo',
    icon: '📱',
    accountTitle: 'Ví điện tử MoMo',
    accountNumber: '0909 888 999',
    accountOwner: 'T-COMPANION PAY',
  },
  {
    id: 'VNPAY',
    label: 'VNPay QR',
    icon: '💳',
    accountTitle: 'Cổng thanh toán VNPay',
    accountNumber: 'VNPAY-TCOMPANION-2026',
    accountOwner: 'T-COMPANION VN',
  },
];

export default function PaymentModal({
  isOpen,
  title = 'Thanh toán đơn đặt lịch',
  subtitle,
  amount,
  initialMethod = 'BANK_TRANSFER',
  processing = false,
  allowPayLater = false,
  onConfirmPaid,
  onPayLater,
  onClose,
}: Props) {
  const [selectedMethod, setSelectedMethod] = useState<OnlinePaymentMethod>(initialMethod);

  if (!isOpen) return null;

  const activeInfo = METHODS.find((m) => m.id === selectedMethod) || METHODS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
      <div className="bg-[#1c1c24] border border-[#2d2d3a] rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl text-white">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="text-xl font-black text-white">{title}</h3>
            {subtitle && <p className="text-sm text-gray-400 mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xl leading-none px-2 py-1"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        {/* Số tiền cần thanh toán */}
        <div className="bg-[#111116] border border-[#2d2d3a] rounded-2xl p-4 mb-5 flex items-center justify-between">
          <span className="text-sm text-gray-400">Tổng thanh toán</span>
          <span className="text-2xl font-black text-emerald-400">
            {amount.toLocaleString('vi-VN')} đ
          </span>
        </div>

        {/* Chọn phương thức thanh toán */}
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
            Chọn phương thức thanh toán
          </p>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((method) => {
              const active = selectedMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  disabled={processing}
                  onClick={() => setSelectedMethod(method.id)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center gap-1 ${
                    active
                      ? 'bg-red-600/20 border-red-500 text-white'
                      : 'bg-[#252530] border-[#333342] text-gray-300 hover:border-gray-500'
                  }`}
                >
                  <span className="text-lg">{method.icon}</span>
                  <span className="text-center leading-tight">{method.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Thông tin chuyển khoản / QR mô phỏng */}
        <div className="bg-[#252530] border border-[#333342] rounded-2xl p-4 mb-5 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-gray-400">Kênh thanh toán:</span>
            <span className="font-semibold text-white">{activeInfo.accountTitle}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-400">Số TK / Mã ví:</span>
            <span className="font-mono font-bold text-amber-300">{activeInfo.accountNumber}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-400">Chủ tài khoản:</span>
            <span className="font-semibold text-white">{activeInfo.accountOwner}</span>
          </div>
          <div className="pt-2 border-t border-[#333342] text-xs text-gray-400">
            Sau khi chuyển đúng số tiền, nhấn <strong className="text-emerald-400">Xác nhận đã thanh toán</strong> để hệ thống ghi nhận giao dịch.
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={processing}
            onClick={() => onConfirmPaid(selectedMethod)}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl transition-all"
          >
            {processing ? 'Đang xử lý thanh toán...' : '✅ Xác nhận đã thanh toán'}
          </button>

          {allowPayLater && onPayLater && (
            <button
              type="button"
              disabled={processing}
              onClick={() => onPayLater(selectedMethod)}
              className="w-full bg-[#2a2a38] hover:bg-[#333342] disabled:opacity-50 text-gray-200 font-semibold py-3 rounded-xl transition-all border border-[#3f3f5a] text-sm"
            >
              Đặt lịch trước (Thanh toán sau)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
