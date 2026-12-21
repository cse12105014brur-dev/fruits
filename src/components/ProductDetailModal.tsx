import React, { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { CATEGORY_LABELS, Product } from '../types';
import { SafeImage } from './SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variantLabel: string, unitPrice: number, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToCart }: ProductDetailModalProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setSelectedIndex(0);
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const variants = product.variants.length > 0
    ? product.variants
    : [{ label: product.unitLabel, price: product.basePrice, stock: product.stock }];
  const activeVariant = variants[selectedIndex] || variants[0];
  const lineTotal = activeVariant.price * quantity;
  const catLabel = CATEGORY_LABELS[product.category]?.en || product.category;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-white border border-[#E6E7E2] max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center bg-white/95 border border-[#E6E7E2] text-[#181A18] hover:bg-[#F2F3EE] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-[#EFEEEA] aspect-[4/3] md:aspect-auto md:min-h-[440px]">
          <SafeImage
            src={product.imageUrl}
            alt={product.name}
            fallbackTitle={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#5F6560] mb-3">
              <span>{catLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{product.origin}</span>
              {product.tag ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#1B4332] font-medium">{product.tag}</span>
                </>
              ) : null}
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#181A18] tracking-tight">
              {product.name}
            </h2>
            {product.banglaName ? (
              <p className="text-sm text-[#5F6560] mt-1">{product.banglaName}</p>
            ) : null}

            <div className="flex items-baseline gap-3 mt-5 pb-5 border-b border-[#E6E7E2]">
              <span className="font-mono tabular-nums text-2xl font-medium text-[#181A18]">
                ৳{activeVariant.price.toLocaleString('en-IN')}
              </span>
              {product.comparePrice > product.basePrice && selectedIndex === 0 ? (
                <span className="font-mono tabular-nums text-sm text-[#8A908A] line-through">
                  ৳{product.comparePrice.toLocaleString('en-IN')}
                </span>
              ) : null}
              <span className="text-xs text-[#5F6560] ml-auto tabular-nums">
                {activeVariant.stock > 0 ? `${activeVariant.stock} available` : 'Out of stock'}
              </span>
            </div>

            <p className="text-sm text-[#3F4540] leading-relaxed mt-5">
              {product.description}
            </p>

            <div className="mt-6">
              <p className="text-xs font-medium text-[#5F6560] mb-2.5">
                Select Package Size
              </p>
              <div className="grid grid-cols-2 gap-2">
                {variants.map((variant, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={`${variant.label}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedIndex(idx);
                        setQuantity(1);
                      }}
                      className={`px-3 py-2.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1B4332] bg-[#F2F7F4] text-[#181A18]'
                          : 'border-[#E6E7E2] bg-white text-[#3F4540] hover:border-[#BFC4BC]'
                      }`}
                    >
                      <span className="block text-sm font-medium truncate">{variant.label}</span>
                      <span className="block text-xs font-mono tabular-nums text-[#5F6560] mt-0.5">
                        ৳{variant.price.toLocaleString('en-IN')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-[#E6E7E2] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="inline-flex items-center justify-between border border-[#E6E7E2] h-11 px-1 shrink-0">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-9 h-9 flex items-center justify-center text-[#181A18] hover:bg-[#F2F3EE] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-sm font-mono tabular-nums font-medium">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="w-9 h-9 flex items-center justify-center text-[#181A18] hover:bg-[#F2F3EE] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={activeVariant.stock <= 0}
              onClick={() => {
                onAddToCart(product, activeVariant.label, activeVariant.price, quantity);
                onClose();
              }}
              className="flex-1 h-11 px-5 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Add to Bag — ৳{lineTotal.toLocaleString('en-IN')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
