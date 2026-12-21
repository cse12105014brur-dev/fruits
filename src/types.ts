export type ProductCategory =
  | 'mangoes'
  | 'dragon-fruit'
  | 'dates'
  | 'citrus'
  | 'jaggery'
  | 'combos';

export interface ProductVariant {
  label: string;
  price: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  banglaName: string;
  category: ProductCategory;
  origin: string;
  description: string;
  imageUrl: string;
  basePrice: number;
  comparePrice: number;
  unitLabel: string;
  variants: ProductVariant[];
  stock: number;
  isFeatured: boolean;
  isAvailable: boolean;
  tag: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  name: string;
  banglaName: string;
  imageUrl: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItemPayload {
  productId: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerUid: string;
  customerName: string;
  phone: string;
  division: string;
  address: string;
  note: string;
  deliveryZone: 'dhaka' | 'outside';
  paymentMethod: 'cod';
  items: OrderItemPayload[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTracking {
  orderCode: string;
  status: OrderStatus;
  deliveryZone: 'dhaka' | 'outside';
  itemCount: number;
  totalAmount: number;
  updatedAt?: unknown;
}

export type InquiryStatus = 'new' | 'contacted' | 'closed';

export interface CorporateInquiry {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  estimatedBoxes: number;
  message: string;
  status: InquiryStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  announcementText: string;
  showAnnouncement: boolean;
  helpline: string;
  whatsapp: string;
  email: string;
  rangpurAddress: string;
  dhakaAddress: string;
  deliveryDhaka: number;
  deliveryOutside: number;
  freeDeliveryMin: number;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  name: string;
  addedBy: string;
  createdAt?: unknown;
}

export const CATEGORY_LABELS: Record<ProductCategory, { en: string; bn: string }> = {
  mangoes: { en: 'Mangoes', bn: 'আম' },
  'dragon-fruit': { en: 'Dragon Fruit', bn: 'ড্রাগন ফল' },
  dates: { en: 'Dates', bn: 'খেজুর' },
  citrus: { en: 'Citrus & Malta', bn: 'মাল্টা' },
  jaggery: { en: 'Date Jaggery', bn: 'খেজুর গুড়' },
  combos: { en: 'Combo Boxes', bn: 'কম্বো প্যাকেজ' },
};

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; colorClass: string; stepIndex: number }> = {
  pending: { label: 'Pending', colorClass: 'text-amber-700 bg-amber-50 border-amber-200', stepIndex: 0 },
  confirmed: { label: 'Confirmed', colorClass: 'text-sky-700 bg-sky-50 border-sky-200', stepIndex: 1 },
  packed: { label: 'Packed', colorClass: 'text-indigo-700 bg-indigo-50 border-indigo-200', stepIndex: 2 },
  shipped: { label: 'Shipped', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200', stepIndex: 3 },
  delivered: { label: 'Delivered', colorClass: 'text-[#1B4332] bg-[#E8F3EC] border-[#B7D7C5]', stepIndex: 4 },
  cancelled: { label: 'Cancelled', colorClass: 'text-red-700 bg-red-50 border-red-200', stepIndex: -1 },
};

export const BD_DIVISIONS = [
  'Dhaka',
  'Rangpur',
  'Rajshahi',
  'Chattogram',
  'Sylhet',
  'Khulna',
  'Barishal',
  'Mymensingh',
] as const;

export const OWNER_ADMIN_EMAIL = 'cse12105014brur@gmail.com';
