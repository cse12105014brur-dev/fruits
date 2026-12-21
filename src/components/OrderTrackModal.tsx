import React, { useEffect, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { ORDER_STATUS_META, OrderTracking } from '../types';
import { lookupOrderTracking } from '../lib/storeApi';

interface OrderTrackModalProps {
  open: boolean;
  initialCode?: string;
  recentOrders: { orderCode: string; totalAmount: number }[];
  onClose: () => void;
}

const STEPS = ['pending', 'confirmed', 'packed', 'shipped', 'delivered'] as const;

export function OrderTrackModal({ open, initialCode = '', recentOrders, onClose }: OrderTrackModalProps) {
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OrderTracking | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function runLookup(targetCode: string) {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setNotFound(false);
    setResult(null);
    try {
      const data = await lookupOrderTracking(clean);
      if (data) {
        setResult(data);
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }

  const activeStep = result ? ORDER_STATUS_META[result.status]?.stepIndex ?? 0 : -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Track Order"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#E6E7E2] p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#181A18]">Track Your Order</h2>
            <p className="text-sm text-[#5F6560] mt-1">
              Enter your order code (e.g. PF-48291A) to check dispatch status.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracker"
            className="w-9 h-9 flex items-center justify-center text-[#181A18] hover:bg-[#F2F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runLookup(code);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="PF-XXXXX"
            aria-label="Order tracking code"
            className="flex-1 h-11 px-3.5 text-sm font-mono border border-[#D8DBD3] bg-white focus:border-[#1B4332] outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-11 px-5 inline-flex items-center gap-2 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking...' : 'Check'}</span>
          </button>
        </form>

        {recentOrders.length > 0 && !result ? (
          <div className="mt-4 pt-4 border-t border-[#E6E7E2]">
            <p className="text-xs text-[#5F6560] mb-2">Recent orders on this device</p>
            <div className="flex flex-wrap gap-2">
              {recentOrders.slice(0, 4).map((o) => (
                <button
                  key={o.orderCode}
                  type="button"
                  onClick={() => {
                    setCode(o.orderCode);
                    runLookup(o.orderCode);
                  }}
                  className="px-3 py-1.5 text-xs font-mono border border-[#E6E7E2] text-[#181A18] hover:border-[#1B4332] hover:text-[#1B4332] transition-colors cursor-pointer"
                >
                  {o.orderCode} · ৳{o.totalAmount.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {notFound ? (
          <p className="mt-5 text-sm text-red-700 bg-red-50 border border-red-200 p-3.5">
            No order found with code <span className="font-mono font-medium">{code}</span>. Please double-check the code from your confirmation receipt.
          </p>
        ) : null}

        {result ? (
          <div className="mt-6 pt-5 border-t border-[#E6E7E2]">
            <div className="flex items-center justify-between gap-2 text-sm mb-5">
              <div>
                <p className="font-mono font-semibold text-[#181A18]">{result.orderCode}</p>
                <p className="text-xs text-[#5F6560] mt-0.5 tabular-nums">
                  {result.itemCount} item{result.itemCount === 1 ? '' : 's'} ·{' '}
                  {result.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'} · ৳
                  {result.totalAmount.toLocaleString('en-IN')}
                </p>
              </div>
              <span className="text-xs font-medium text-[#1B4332]">
                {ORDER_STATUS_META[result.status]?.label}
              </span>
            </div>

            {result.status === 'cancelled' ? (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-3">
                This order was cancelled. Please contact our helpline if you need assistance.
              </p>
            ) : (
              <ol className="space-y-3">
                {STEPS.map((st, idx) => {
                  const done = idx <= activeStep;
                  return (
                    <li key={st} className="flex items-center gap-3 text-sm">
                      <span
                        className={`w-6 h-6 flex items-center justify-center border shrink-0 ${
                          done
                            ? 'bg-[#1B4332] border-[#1B4332] text-white'
                            : 'bg-white border-[#D8DBD3] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span className={done ? 'text-[#181A18] font-medium' : 'text-[#8A908A]'}>
                        {ORDER_STATUS_META[st].label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
