import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CartItem,
  Product,
  ProductCategory,
  StoreSettings,
} from '../types';
import { HERO_IMAGE } from '../data/seedCatalog';
import { submitCorporateInquiry } from '../lib/storeApi';
import { SafeImage } from './SafeImage';
import { ProductDetailModal } from './ProductDetailModal';
import { CartCheckoutDrawer } from './CartCheckoutDrawer';
import { OrderTrackModal } from './OrderTrackModal';

interface StorefrontProps {
  products: Product[];
  loadingProducts: boolean;
  settings: StoreSettings;
  cart: CartItem[];
  onAddToCart: (product: Product, variantLabel: string, unitPrice: number, quantity: number) => void;
  onUpdateCartQty: (productId: string, variantLabel: string, delta: number) => void;
  onRemoveCartItem: (productId: string, variantLabel: string) => void;
  onClearCart: () => void;
  onNavigateAdmin: () => void;
}

const FILTER_KEYS: ('all' | ProductCategory)[] = [
  'all',
  'mangoes',
  'dragon-fruit',
  'dates',
  'citrus',
  'jaggery',
  'combos',
];

const RECENT_ORDERS_KEY = 'pf_recent_orders_v1';

export function Storefront({
  products,
  loadingProducts,
  settings,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onClearCart,
  onNavigateAdmin,
}: StorefrontProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [recentOrders, setRecentOrders] = useState<{ orderCode: string; totalAmount: number }[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_ORDERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [toastMsg, setToastMsg] = useState('');

  // Corporate Gift Box form
  const [corpCompany, setCorpCompany] = useState('');
  const [corpName, setCorpName] = useState('');
  const [corpPhone, setCorpPhone] = useState('');
  const [corpEmail, setCorpEmail] = useState('');
  const [corpBoxes, setCorpBoxes] = useState('50');
  const [corpMessage, setCorpMessage] = useState('');
  const [corpSubmitting, setCorpSubmitting] = useState(false);
  const [corpSuccess, setCorpSuccess] = useState(false);
  const [corpError, setCorpError] = useState('');

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.banglaName.toLowerCase().includes(q) ||
        p.origin.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, activeCategory, searchQuery]);

  function showToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2200);
  }

  function handleQuickAdd(product: Product) {
    const firstVariant = product.variants[0] || {
      label: product.unitLabel,
      price: product.basePrice,
      stock: product.stock,
    };
    onAddToCart(product, firstVariant.label, firstVariant.price, 1);
    showToast(`Added ${product.name} (${firstVariant.label}) to bag`);
  }

  function handleOrderPlaced(orderCode: string, totalAmount: number) {
    const next = [{ orderCode, totalAmount }, ...recentOrders].slice(0, 6);
    setRecentOrders(next);
    try {
      window.localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  async function handleCorporateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCorpError('');
    setCorpSuccess(false);
    if (corpCompany.trim().length < 2 || corpName.trim().length < 2 || corpPhone.trim().length < 8) {
      setCorpError('Please fill in company name, contact name, and phone number.');
      return;
    }
    setCorpSubmitting(true);
    try {
      await submitCorporateInquiry({
        companyName: corpCompany,
        contactName: corpName,
        phone: corpPhone,
        email: corpEmail,
        estimatedBoxes: Number(corpBoxes) || 25,
        message: corpMessage.trim() || 'Interested in customized corporate fruit gift boxes.',
      });
      setCorpSuccess(true);
      setCorpCompany('');
      setCorpName('');
      setCorpPhone('');
      setCorpEmail('');
      setCorpBoxes('50');
      setCorpMessage('');
    } catch {
      setCorpError('Could not submit your inquiry right now. Please reach us by phone.');
    } finally {
      setCorpSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#181A18]">
      {/* Slim Dismissible Announcement Bar */}
      {settings.showAnnouncement && settings.announcementText && !bannerDismissed ? (
        <div className="bg-[#1B4332] text-white text-xs h-9 px-4 flex items-center justify-between gap-4">
          <div className="w-6 shrink-0 hidden sm:block" />
          <p className="truncate text-center font-medium">{settings.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="w-6 h-6 flex items-center justify-center opacity-80 hover:opacity-100 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-[#E6E7E2]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#181A18] whitespace-nowrap shrink-0"
          >
            {settings.storeName || 'Premium Fruits'}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#474D47]">
            <a
              href="#collection"
              className="hover:text-[#181A18] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              Shop
            </a>
            <a
              href="#orchards"
              className="hover:text-[#181A18] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              Our Orchards
            </a>
            <a
              href="#corporate"
              className="hover:text-[#181A18] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              Corporate
            </a>
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="hover:text-[#181A18] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Track Order
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">Bag ({totalBagCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden w-10 h-10 flex items-center justify-center border border-[#E6E7E2] text-[#181A18] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="md:hidden border-t border-[#E6E7E2] bg-white px-4 py-3 flex flex-col gap-1">
            <a
              href="#collection"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#181A18] border-b border-[#F0F1EC]"
            >
              Shop
            </a>
            <a
              href="#orchards"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#181A18] border-b border-[#F0F1EC]"
            >
              Our Orchards
            </a>
            <a
              href="#corporate"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#181A18] border-b border-[#F0F1EC]"
            >
              Corporate Gifts
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setTrackOpen(true);
              }}
              className="py-2.5 text-sm font-medium text-left text-[#181A18] cursor-pointer"
            >
              Track Order
            </button>
          </div>
        ) : null}
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Storefront Hero Split */}
        <section className="border-b border-[#E6E7E2] bg-white">
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 px-4 sm:px-8 lg:pr-12 py-12 lg:py-20 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#1B4332] tracking-wide mb-4">
                Rangpur Head Office · Dhaka Warehouse
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-semibold text-[#181A18] tracking-tight">
                Safe, orchard-fresh fruits delivered nationwide.
              </h1>
              <p className="text-base text-[#5F6560] leading-relaxed mt-5 max-w-[46ch]">
                {settings.tagline}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#collection"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] transition-colors whitespace-nowrap"
                >
                  <span>Shop This Harvest</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setTrackOpen(true)}
                  className="px-4 py-3 text-sm font-medium text-[#181A18] hover:text-[#1B4332] underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Track an order
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#ECEEE8] min-h-[300px] sm:min-h-[420px] lg:min-h-[520px] relative overflow-hidden">
              <SafeImage
                src={HERO_IMAGE}
                alt="Handcrafted wooden crate of ripe Katimon mangoes, red dragon fruit, Medjool dates, and fresh malta citrus"
                fallbackTitle="Fresh Orchard Harvest"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* 4-column Service Strip */}
          <div className="border-t border-[#E6E7E2] bg-[#FAFBF9]">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E6E7E2]">
              <div className="py-5 pr-4 lg:px-6 lg:first:pl-0">
                <p className="text-sm font-semibold text-[#181A18]">Direct from Orchards</p>
                <p className="text-xs text-[#5F6560] mt-1">North Bengal contracted gardens</p>
              </div>
              <div className="py-5 pl-4 lg:px-6">
                <p className="text-sm font-semibold text-[#181A18]">Zero Chemical Ripening</p>
                <p className="text-xs text-[#5F6560] mt-1">Naturally matured & hand-sorted</p>
              </div>
              <div className="py-5 pr-4 lg:px-6">
                <p className="text-sm font-semibold text-[#181A18]">24–72 Hour Delivery</p>
                <p className="text-xs text-[#5F6560] mt-1">Dhaka ৳{settings.deliveryDhaka} · Nationwide ৳{settings.deliveryOutside}</p>
              </div>
              <div className="py-5 pl-4 lg:px-6 lg:last:pr-0">
                <p className="text-sm font-semibold text-[#181A18]">Cash on Delivery</p>
                <p className="text-xs text-[#5F6560] mt-1">Inspect fruits at your doorstep</p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Featured Collection Grid */}
        <section id="collection" className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16 lg:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E6E7E2]">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#181A18] tracking-tight">
                Seasonal Harvest
              </h2>
              <p className="text-sm text-[#5F6560] mt-2">
                Handpicked batches packed in ventilated crates for safe nationwide delivery.
              </p>
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#787F79] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mango, dates, malta..."
                aria-label="Search products"
                className="w-full h-11 pl-10 pr-4 text-sm bg-white border border-[#E6E7E2] focus:border-[#1B4332] outline-none"
              />
            </div>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex items-center gap-1 overflow-x-auto py-5 mb-4">
            {FILTER_KEYS.map((key) => {
              const active = activeCategory === key;
              const label = key === 'all' ? 'All Harvest' : CATEGORY_LABELS[key].en;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveCategory(key)}
                  className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B4332] text-white'
                      : 'bg-white text-[#474D47] border border-[#E6E7E2] hover:border-[#BFC4BC] hover:text-[#181A18]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="bg-white border border-[#E6E7E2] animate-pulse">
                  <div className="aspect-[4/3] bg-[#EAEBE6]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-28 bg-[#EAEBE6]" />
                    <div className="h-5 w-44 bg-[#EAEBE6]" />
                    <div className="h-4 w-24 bg-[#EAEBE6]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E6E7E2] p-14 text-center">
              <p className="font-display text-xl text-[#181A18]">No fruits match your filter</p>
              <p className="text-sm text-[#5F6560] mt-2">
                Try another category or clear your search term.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('all');
                  setSearchQuery('');
                }}
                className="mt-5 px-5 py-2.5 text-sm font-medium text-[#1B4332] border border-[#1B4332] hover:bg-[#F2F7F4] cursor-pointer"
              >
                Show All Fruits
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {filteredProducts.map((product) => {
                const defaultVariant = product.variants[0] || {
                  label: product.unitLabel,
                  price: product.basePrice,
                  stock: product.stock,
                };
                const hasDiscount = product.comparePrice > defaultVariant.price;
                return (
                  <article
                    key={product.id}
                    className="group bg-white border border-[#E6E7E2] flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="block w-full aspect-[4/3] bg-[#EFEEEA] overflow-hidden text-left cursor-pointer"
                    >
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        fallbackTitle={product.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#5F6560]">
                          <span className="truncate">
                            {product.origin} · {defaultVariant.label}
                          </span>
                          {product.tag ? (
                            <span className="text-[#1B4332] font-medium shrink-0">
                              {product.tag}
                            </span>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="text-left mt-2 block w-full cursor-pointer"
                        >
                          <h3 className="font-sans text-base font-semibold text-[#181A18] group-hover:text-[#1B4332] transition-colors truncate">
                            {product.name}
                          </h3>
                          {product.banglaName ? (
                            <p className="text-xs text-[#5F6560] mt-0.5 truncate">
                              {product.banglaName}
                            </p>
                          ) : null}
                        </button>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#F0F1EC] flex items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-base font-semibold text-[#181A18]">
                            ৳{defaultVariant.price.toLocaleString('en-IN')}
                          </span>
                          {hasDiscount ? (
                            <span className="font-mono tabular-nums text-xs text-[#8A908A] line-through">
                              ৳{product.comparePrice.toLocaleString('en-IN')}
                            </span>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          disabled={product.stock <= 0}
                          onClick={() => handleQuickAdd(product)}
                          className="px-4 py-2 text-xs font-medium text-[#1B4332] border border-[#1B4332] hover:bg-[#1B4332] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {product.stock <= 0 ? 'Sold Out' : 'Add to Bag'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: Our Orchards Story & Corporate Gifting */}
        <section id="orchards" className="border-t border-[#E6E7E2] bg-white">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-medium text-[#1B4332] tracking-wide">
                North Bengal Agritech Chain
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#181A18] leading-tight">
                Grown with transparent orchard care, shipped straight to your table.
              </h2>
              <p className="text-base text-[#5F6560] leading-relaxed">
                Starting from contracted gardens across Rangpur, Dinajpur, Rajshahi, and
                Panchagarh, every harvest is inspected at our grading desk before packing into
                crush-resistant ventilated crates. Our Dhaka warehouse in Keraniganj enables fast
                same-week fulfillment across all 8 divisions.
              </p>

              <dl className="grid grid-cols-2 gap-x-8 gap-y-6 pt-6 border-t border-[#E6E7E2]">
                <div>
                  <dt className="text-xs text-[#5F6560]">Dispatch Window</dt>
                  <dd className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-1">
                    24–72 hrs
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5F6560]">Free Delivery Threshold</dt>
                  <dd className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-1">
                    ৳{settings.freeDeliveryMin.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5F6560]">Chemical Ripening</dt>
                  <dd className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-1">
                    0%
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5F6560]">Delivery Coverage</dt>
                  <dd className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-1">
                    64 Districts
                  </dd>
                </div>
              </dl>
            </div>

            <div id="corporate" className="lg:col-span-6 bg-[#F7F7F5] border border-[#E6E7E2] p-6 sm:p-8">
              <h3 className="font-display text-2xl font-semibold text-[#181A18]">
                Corporate Gift Boxes
              </h3>
              <p className="text-sm text-[#5F6560] mt-1.5 mb-6 leading-relaxed">
                Custom-branded mango crates, Medjool date boxes, and seasonal fruit hampers for
                teams, clients, and festivals.
              </p>

              {corpSuccess ? (
                <div className="bg-white border border-[#B7D7C5] p-6 text-center">
                  <CheckCircle2 className="w-8 h-8 text-[#1B4332] mx-auto mb-2" strokeWidth={1.6} />
                  <p className="text-sm font-semibold text-[#181A18]">Inquiry Received</p>
                  <p className="text-xs text-[#5F6560] mt-1">
                    Our corporate desk will contact you shortly with tailored box pricing.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCorpSuccess(false)}
                    className="mt-4 text-xs font-medium text-[#1B4332] underline cursor-pointer"
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCorporateSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="corp-company" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                        Company Name
                      </label>
                      <input
                        id="corp-company"
                        type="text"
                        required
                        maxLength={120}
                        value={corpCompany}
                        onChange={(e) => setCorpCompany(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#D8DBD3] focus:border-[#1B4332] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="corp-name" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                        Contact Person
                      </label>
                      <input
                        id="corp-name"
                        type="text"
                        required
                        maxLength={100}
                        value={corpName}
                        onChange={(e) => setCorpName(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#D8DBD3] focus:border-[#1B4332] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="corp-phone" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                        Phone Number
                      </label>
                      <input
                        id="corp-phone"
                        type="tel"
                        required
                        maxLength={24}
                        value={corpPhone}
                        onChange={(e) => setCorpPhone(e.target.value)}
                        placeholder="017XX-XXXXXX"
                        className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DBD3] focus:border-[#1B4332] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="corp-boxes" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                        Estimated Boxes
                      </label>
                      <input
                        id="corp-boxes"
                        type="number"
                        min={1}
                        max={100000}
                        value={corpBoxes}
                        onChange={(e) => setCorpBoxes(e.target.value)}
                        className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#D8DBD3] focus:border-[#1B4332] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="corp-email" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                      Email (Optional)
                    </label>
                    <input
                      id="corp-email"
                      type="email"
                      maxLength={120}
                      value={corpEmail}
                      onChange={(e) => setCorpEmail(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#D8DBD3] focus:border-[#1B4332] outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="corp-msg" className="block text-xs font-medium text-[#3F4540] mb-1.5">
                      Requirements
                    </label>
                    <textarea
                      id="corp-msg"
                      rows={3}
                      maxLength={800}
                      value={corpMessage}
                      onChange={(e) => setCorpMessage(e.target.value)}
                      placeholder="Preferred fruits, branding logo requirement, target delivery date..."
                      className="w-full p-3 text-sm bg-white border border-[#D8DBD3] focus:border-[#1B4332] outline-none resize-none"
                    />
                  </div>

                  {corpError ? (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5">
                      {corpError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={corpSubmitting}
                    className="w-full h-11 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {corpSubmitting ? 'Submitting...' : 'Request Corporate Quote'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#181A18] text-[#E6E7E2] border-t border-[#282C28]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-3">
            <p className="font-display text-xl font-semibold text-white">
              {settings.storeName || 'Premium Fruits'}
            </p>
            <p className="text-sm text-[#A3AAA3] leading-relaxed max-w-xs">
              Safe, traceable seasonal fruits, premium imported dates, and traditional date jaggery
              delivered across Bangladesh.
            </p>
          </div>

          <div className="md:col-span-4 space-y-3 text-sm">
            <p className="font-medium text-white">Orchard Hubs</p>
            <p className="flex items-start gap-2.5 text-[#A3AAA3] leading-relaxed">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#7CA98E]" />
              <span>
                <strong className="text-[#E6E7E2] font-medium">Rangpur Head Office:</strong>{' '}
                {settings.rangpurAddress}
              </span>
            </p>
            <p className="flex items-start gap-2.5 text-[#A3AAA3] leading-relaxed">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#7CA98E]" />
              <span>
                <strong className="text-[#E6E7E2] font-medium">Dhaka Warehouse:</strong>{' '}
                {settings.dhakaAddress}
              </span>
            </p>
          </div>

          <div className="md:col-span-4 space-y-3 text-sm">
            <p className="font-medium text-white">Customer Support</p>
            <p className="flex items-center gap-2.5 text-[#A3AAA3] font-mono">
              <Phone className="w-4 h-4 shrink-0 text-[#7CA98E]" />
              <span>{settings.helpline}</span>
            </p>
            <p className="flex items-center gap-2.5 text-[#A3AAA3] font-mono">
              <MessageCircle className="w-4 h-4 shrink-0 text-[#7CA98E]" />
              <span>WhatsApp: {settings.whatsapp}</span>
            </p>
            <p className="flex items-center gap-2.5 text-[#A3AAA3]">
              <Mail className="w-4 h-4 shrink-0 text-[#7CA98E]" />
              <span className="truncate">{settings.email}</span>
            </p>
          </div>
        </div>

        <div className="border-t border-[#282C28]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8D958D]">
            <p>© {new Date().getFullYear()} {settings.storeName || 'Premium Fruits'}. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setTrackOpen(true)}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Track Order
              </button>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateAdmin();
                }}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Admin Panel
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toastMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#181A18] text-white text-xs font-medium px-4 py-3 border border-[#2F342F] flex items-center gap-3"
        >
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => {
              setToastMsg('');
              setCartOpen(true);
            }}
            className="text-[#8CE0AE] underline cursor-pointer whitespace-nowrap"
          >
            View Bag
          </button>
        </div>
      ) : null}

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={(product, variantLabel, unitPrice, quantity) => {
          onAddToCart(product, variantLabel, unitPrice, quantity);
          showToast(`Added ${product.name} (${variantLabel}) to bag`);
        }}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        items={cart}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={onUpdateCartQty}
        onRemoveItem={onRemoveCartItem}
        onClearCart={onClearCart}
        onOrderPlaced={handleOrderPlaced}
      />

      <OrderTrackModal
        open={trackOpen}
        recentOrders={recentOrders}
        onClose={() => setTrackOpen(false)}
      />
    </div>
  );
}
