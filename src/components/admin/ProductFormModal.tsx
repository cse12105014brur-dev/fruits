import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  Product,
  ProductCategory,
  ProductVariant,
} from '../../types';
import { PRODUCT_IMAGES } from '../../data/seedCatalog';
import { slugifyId } from '../../lib/storeApi';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  onClose: () => void;
  onSave: (product: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Mango', url: PRODUCT_IMAGES.mango },
  { label: 'Dragon Fruit', url: PRODUCT_IMAGES.dragon },
  { label: 'Medjool Dates', url: PRODUCT_IMAGES.dates },
  { label: 'Siki Malta', url: PRODUCT_IMAGES.malta },
  { label: 'Jaggery & Combo', url: PRODUCT_IMAGES.jaggery },
];

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ProductCategory[];

export function ProductFormModal({ open, editingProduct, onClose, onSave }: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [banglaName, setBanglaName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('mangoes');
  const [origin, setOrigin] = useState('Rangpur Orchard');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(PRODUCT_IMAGES.mango);
  const [comparePrice, setComparePrice] = useState('0');
  const [tag, setTag] = useState('');
  const [isFeatured, setIsFeatured] = useState(true);
  const [isAvailable, setIsAvailable] = useState(true);
  const [variants, setVariants] = useState<ProductVariant[]>([
    { label: '3 kg crate', price: 1080, stock: 50 },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingProduct) {
      setName(editingProduct.name);
      setBanglaName(editingProduct.banglaName);
      setCategory(editingProduct.category);
      setOrigin(editingProduct.origin);
      setDescription(editingProduct.description);
      setImageUrl(editingProduct.imageUrl);
      setComparePrice(String(editingProduct.comparePrice || 0));
      setTag(editingProduct.tag || '');
      setIsFeatured(editingProduct.isFeatured);
      setIsAvailable(editingProduct.isAvailable);
      setVariants(
        editingProduct.variants.length > 0
          ? editingProduct.variants.map((v) => ({ ...v }))
          : [{ label: editingProduct.unitLabel, price: editingProduct.basePrice, stock: editingProduct.stock }],
      );
    } else {
      setName('');
      setBanglaName('');
      setCategory('mangoes');
      setOrigin('Rangpur Orchard');
      setDescription('');
      setImageUrl(PRODUCT_IMAGES.mango);
      setComparePrice('0');
      setTag('');
      setIsFeatured(true);
      setIsAvailable(true);
      setVariants([{ label: '3 kg crate', price: 1000, stock: 50 }]);
    }
  }, [open, editingProduct]);

  if (!open) return null;

  function updateVariant(idx: number, field: keyof ProductVariant, value: string) {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== idx) return v;
        if (field === 'label') return { ...v, label: value };
        return { ...v, [field]: Number(value) || 0 };
      }),
    );
  }

  function addVariant() {
    if (variants.length >= 8) return;
    setVariants((prev) => [...prev, { label: '', price: 0, stock: 25 }]);
  }

  function removeVariant(idx: number) {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Product name must be at least 2 characters.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Please add a short product description.');
      return;
    }
    const validVariants = variants.filter((v) => v.label.trim() && v.price > 0);
    if (validVariants.length === 0) {
      setError('Add at least one package size with a valid price.');
      return;
    }
    const totalStock = validVariants.reduce((s, v) => s + Math.max(0, Number(v.stock) || 0), 0);
    const id = editingProduct ? editingProduct.id : slugifyId(`${name}-${Date.now().toString(36)}`);

    setSaving(true);
    try {
      await onSave(
        {
          id,
          name: name.trim(),
          banglaName: banglaName.trim(),
          category,
          origin: origin.trim() || 'Rangpur Orchard',
          description: description.trim(),
          imageUrl: imageUrl.trim() || PRODUCT_IMAGES.mango,
          basePrice: validVariants[0].price,
          comparePrice: Math.max(0, Number(comparePrice) || 0),
          unitLabel: validVariants[0].label.trim(),
          variants: validVariants,
          stock: totalStock,
          isFeatured,
          isAvailable,
          tag: tag.trim(),
        },
        !editingProduct,
      );
      onClose();
    } catch {
      setError('Failed to save product. Check your admin permissions and field values.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? 'Edit Product' : 'Add Product'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-[#E2E4DE] max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E4DE] flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <h2 className="font-display text-xl font-semibold text-[#181A18]">
            {editingProduct ? 'Edit Product' : 'Add New Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="w-9 h-9 flex items-center justify-center hover:bg-[#F3F4F0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#474D47] mb-1">Product Name (English)</label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Katimon Mango"
                className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#474D47] mb-1">Bangla Name (Optional)</label>
              <input
                type="text"
                maxLength={120}
                value={banglaName}
                onChange={(e) => setBanglaName(e.target.value)}
                placeholder="e.g. পাকা কাটিমন আম"
                className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#474D47] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full h-10 px-3 text-sm border border-[#D4D7D0] bg-white focus:border-[#1B4332] outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c].en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#474D47] mb-1">Origin / Orchard</label>
              <input
                type="text"
                required
                maxLength={80}
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#474D47] mb-1">Short Label (Optional)</label>
              <input
                type="text"
                maxLength={40}
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Best Seller / Pre-Order"
                className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#474D47] mb-1">Description</label>
            <textarea
              required
              rows={3}
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none resize-none"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#474D47]">Image URL or Studio Preset</label>
            <input
              type="text"
              required
              maxLength={500}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full h-10 px-3 text-xs font-mono border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
            />
            <div className="flex flex-wrap gap-2">
              {IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setImageUrl(preset.url)}
                  className={`px-3 py-1 text-xs border transition-colors cursor-pointer ${
                    imageUrl === preset.url
                      ? 'border-[#1B4332] bg-[#F2F7F4] text-[#1B4332] font-medium'
                      : 'border-[#E2E4DE] text-[#5F6560] hover:text-[#181A18]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-[#474D47]">
                Package Variants (Weight / Price in ৳ / Stock)
              </label>
              <button
                type="button"
                onClick={addVariant}
                disabled={variants.length >= 8}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] hover:underline disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Size</span>
              </button>
            </div>
            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={v.label}
                    onChange={(e) => updateVariant(idx, 'label', e.target.value)}
                    placeholder="e.g. 5 kg crate"
                    className="col-span-5 h-9 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    max={500000}
                    value={v.price || ''}
                    onChange={(e) => updateVariant(idx, 'price', e.target.value)}
                    placeholder="Price (৳)"
                    className="col-span-3 h-9 px-3 text-sm font-mono tabular-nums border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    value={v.stock}
                    onChange={(e) => updateVariant(idx, 'stock', e.target.value)}
                    placeholder="Stock"
                    className="col-span-3 h-9 px-3 text-sm font-mono tabular-nums border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeVariant(idx)}
                    disabled={variants.length <= 1}
                    aria-label="Remove variant"
                    className="col-span-1 h-9 flex items-center justify-center text-[#8A908A] hover:text-red-700 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E2E4DE] items-center">
            <div>
              <label className="block text-xs font-medium text-[#474D47] mb-1">
                Compare / Regular Price (৳)
              </label>
              <input
                type="number"
                min={0}
                max={500000}
                value={comparePrice}
                onChange={(e) => setComparePrice(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono tabular-nums border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-[#181A18] cursor-pointer pt-4">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="w-4 h-4 accent-[#1B4332]"
              />
              <span>Visible in Store</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-[#181A18] cursor-pointer pt-4">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#1B4332]"
              />
              <span>Featured Item</span>
            </label>
          </div>

          {error ? (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">{error}</p>
          ) : null}

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E4DE]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#181A18] border border-[#D4D7D0] hover:bg-[#F3F4F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
