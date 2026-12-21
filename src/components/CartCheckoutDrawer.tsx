import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Minus, Plus, Trash2, X } from 'lucide-react';
import { BD_DIVISIONS, CartItem, StoreSettings } from '../types';
import { placeCustomerOrder } from '../lib/storeApi';
import { SafeImage } from './SafeImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (productId: string, variantLabel: string, delta: number) => void;
  onRemoveItem: (productId: string, variantLabel: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (orderCode: string, totalAmount: number) => void;
}

export function CartCheckoutDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [division, setDivision] = useState<string>('Dhaka');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedInfo, setConfirmedInfo] = useState<{ orderCode: string; totalAmount: number } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && step === 'confirmed' && items.length > 0) {
      setStep('cart');
      setConfirmedInfo(null);
    }
    if (!open) {
      setErrorMsg('');
    }
  }, [open, items.length, step]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const deliveryZone: 'dhaka' | 'outside' = division === 'Dhaka' ? 'dhaka' : 'outside';
  const qualifiesFree = settings.freeDeliveryMin > 0 && subtotal >= settings.freeDeliveryMin;
  const deliveryFee = items.length === 0 || qualifiesFree
    ? 0
    : deliveryZone === 'dhaka'
      ? settings.deliveryDhaka
      : settings.deliveryOutside;
  const totalAmount = subtotal + deliveryFee;
  const freeRemaining = Math.max(0, settings.freeDeliveryMin - subtotal);

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (cleanPhone.length < 8) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }
    if (cleanAddress.length < 5) {
      setErrorMsg('Please enter your complete delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const payloadItems = items.map((item) => ({
        productId: item.productId,
        name: item.name,
        variantLabel: item.variantLabel,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.unitPrice * item.quantity,
      }));
      const result = await placeCustomerOrder({
        customerName: cleanName,
        phone: cleanPhone,
        division,
        address: cleanAddress,
        note: note.trim(),
        deliveryZone,
        items: payloadItems,
        subtotal,
        deliveryFee,
      });
      setConfirmedInfo(result);
      onOrderPlaced(result.orderCode, result.totalAmount);
      onClearCart();
      setStep('confirmed');
      setCustomerName('');
      setPhone('');
      setAddress('');
      setNote('');
    } catch {
      setErrorMsg('Could not place your order. Please verify your details and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyCode() {
    if (!confirmedInfo) return;
    navigator.clipboard?.writeText(confirmedInfo.orderCode).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Checkout"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#E6E7E2]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E6E7E2] flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[#181A18]">
            {step === 'cart' && `Your Bag (${items.reduce((s, i) => s + i.quantity, 0)})`}
            {step === 'checkout' && 'Cash on Delivery'}
            {step === 'confirmed' && 'Order Confirmed'}
          </h2>
          <button
            type="button"
            onClick={() => {
              if (step === 'confirmed') setStep('cart');
              onClose();
            }}
            aria-label="Close bag drawer"
            className="w-9 h-9 flex items-center justify-center text-[#181A18] hover:bg-[#F2F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'confirmed' && confirmedInfo ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-12 h-12 text-[#1B4332] mx-auto mb-4" strokeWidth={1.5} />
              <h3 className="font-display text-2xl font-semibold text-[#181A18]">
                Thank you for ordering
              </h3>
              <p className="text-sm text-[#5F6560] mt-2 leading-relaxed">
                Your order is queued for dispatch from our orchard hub. Pay in cash upon delivery.
              </p>

              <div className="mt-6 p-5 bg-[#F7F7F5] border border-[#E6E7E2] text-left space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#5F6560]">Order Tracking Code</span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[#1B4332] hover:underline cursor-pointer"
                  >
                    <span>{confirmedInfo.orderCode}</span>
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                {copied ? (
                  <p className="text-xs text-[#1B4332] text-right">Copied to clipboard</p>
                ) : null}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E6E7E2]">
                  <span className="text-xs text-[#5F6560]">Total Payable (COD)</span>
                  <span className="font-mono tabular-nums text-base font-semibold text-[#181A18]">
                    ৳{confirmedInfo.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setConfirmedInfo(null);
                  onClose();
                }}
                className="mt-6 w-full h-11 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : step === 'cart' ? (
            items.length === 0 ? (
              <div className="py-16 text-center">
                <p className="font-display text-lg text-[#181A18]">Your bag is empty</p>
                <p className="text-sm text-[#5F6560] mt-2">
                  Select fresh mangoes, dates, or a seasonal combo box to begin.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-6 px-5 py-2.5 text-sm font-medium text-[#1B4332] border border-[#1B4332] hover:bg-[#F2F7F4] transition-colors cursor-pointer"
                >
                  Browse Harvest
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {settings.freeDeliveryMin > 0 ? (
                  <div className="pb-4 border-b border-[#E6E7E2]">
                    <p className="text-xs text-[#5F6560]">
                      {qualifiesFree
                        ? 'Your order qualifies for free nationwide delivery.'
                        : `Add ৳${freeRemaining.toLocaleString('en-IN')} more for free nationwide delivery.`}
                    </p>
                    <div className="mt-2 h-1.5 w-full bg-[#ECEEE8] overflow-hidden">
                      <div
                        className="h-full bg-[#1B4332] transition-transform duration-300 origin-left"
                        style={{
                          transform: `scaleX(${Math.min(1, subtotal / settings.freeDeliveryMin)})`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                <ul className="divide-y divide-[#E6E7E2]">
                  {items.map((item) => (
                    <li
                      key={`${item.productId}-${item.variantLabel}`}
                      className="py-4 flex gap-4 items-start"
                    >
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.name}
                        fallbackTitle={item.name}
                        className="w-20 h-16 object-cover bg-[#EFEEEA] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#181A18] truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#5F6560] mt-0.5">{item.variantLabel}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId, item.variantLabel)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#8A908A] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#E6E7E2]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variantLabel, -1)}
                              aria-label="Decrease quantity"
                              className="w-7 h-7 flex items-center justify-center hover:bg-[#F2F3EE] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variantLabel, 1)}
                              aria-label="Increase quantity"
                              className="w-7 h-7 flex items-center justify-center hover:bg-[#F2F3EE] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="text-sm font-mono tabular-nums font-medium text-[#181A18]">
                            ৳{(item.unitPrice * item.quantity).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          ) : (
            <form id="cod-checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              <div>
                <label htmlFor="cod-name" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                  Full Name
                </label>
                <input
                  id="cod-name"
                  type="text"
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Md. Rafiqul Islam"
                  className="w-full h-11 px-3.5 text-sm border border-[#D8DBD3] bg-white focus:border-[#1B4332] outline-none"
                />
              </div>

              <div>
                <label htmlFor="cod-phone" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                  Mobile Number
                </label>
                <input
                  id="cod-phone"
                  type="tel"
                  required
                  maxLength={24}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="w-full h-11 px-3.5 text-sm font-mono border border-[#D8DBD3] bg-white focus:border-[#1B4332] outline-none"
                />
              </div>

              <div>
                <label htmlFor="cod-division" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                  Division
                </label>
                <select
                  id="cod-division"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm border border-[#D8DBD3] bg-white focus:border-[#1B4332] outline-none"
                >
                  {BD_DIVISIONS.map((div) => (
                    <option key={div} value={div}>
                      {div} {div === 'Dhaka' ? `(৳${settings.deliveryDhaka})` : `(৳${settings.deliveryOutside})`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cod-address" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                  Delivery Address
                </label>
                <textarea
                  id="cod-address"
                  required
                  rows={3}
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, Road, Area, Thana / District"
                  className="w-full p-3.5 text-sm border border-[#D8DBD3] bg-white focus:border-[#1B4332] outline-none resize-none"
                />
              </div>

              <div>
                <label htmlFor="cod-note" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                  Delivery Note (Optional)
                </label>
                <input
                  id="cod-note"
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Preferred time or ripeness preference"
                  className="w-full h-11 px-3.5 text-sm border border-[#D8DBD3] bg-white focus:border-[#1B4332] outline-none"
                />
              </div>

              {errorMsg ? (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">
                  {errorMsg}
                </p>
              ) : null}
            </form>
          )}
        </div>

        {step !== 'confirmed' && items.length > 0 ? (
          <div className="px-6 py-5 border-t border-[#E6E7E2] bg-[#FAFBF9] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5F6560]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">৳{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#5F6560]">
                <span>Delivery ({deliveryZone === 'dhaka' ? 'Dhaka' : 'Outside Dhaka'})</span>
                <span className="font-mono tabular-nums">
                  {deliveryFee === 0 ? 'Free' : `৳${deliveryFee.toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#181A18] pt-2 border-t border-[#E6E7E2]">
                <span>Total (Cash on Delivery)</span>
                <span className="font-mono tabular-nums">৳{totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-11 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 h-11 text-sm font-medium text-[#181A18] border border-[#D8DBD3] hover:bg-[#F2F3EE] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="cod-checkout-form"
                  disabled={submitting}
                  className="flex-1 h-11 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {submitting ? 'Placing Order...' : `Confirm Order — ৳${totalAmount.toLocaleString('en-IN')}`}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
