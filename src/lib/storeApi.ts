import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminUser,
  CorporateInquiry,
  InquiryStatus,
  Order,
  OrderStatus,
  OrderTracking,
  Product,
  StoreSettings,
} from '../types';
import { DEFAULT_STORE_SETTINGS, INITIAL_SEED_PRODUCTS } from '../data/seedCatalog';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function slugifyId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (cleaned && VALID_ID_REGEX.test(cleaned)) return cleaned;
  return `item-${Date.now()}`;
}

export function generateOrderCode(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const suffix = chars[Math.floor(Math.random() * chars.length)];
  return `PF-${num}${suffix}`;
}

// ------------------------------------------------------------------
// Public Catalog & Storefront Settings
// ------------------------------------------------------------------
export async function fetchAvailableProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('isAvailable', '==', true),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const path = 'settings/store';
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (snap.exists()) {
      return snap.data() as StoreSettings;
    }
    return DEFAULT_STORE_SETTINGS;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStoreSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  const path = 'settings/store';
  try {
    const ref = doc(db, 'settings', 'store');
    const existing = await getDoc(ref);
    const payload = {
      storeName: settings.storeName.trim().slice(0, 80),
      tagline: settings.tagline.trim().slice(0, 180),
      announcementText: settings.announcementText.trim().slice(0, 180),
      showAnnouncement: Boolean(settings.showAnnouncement),
      helpline: settings.helpline.trim().slice(0, 32),
      whatsapp: settings.whatsapp.trim().slice(0, 32),
      email: settings.email.trim().slice(0, 120),
      rangpurAddress: settings.rangpurAddress.trim().slice(0, 200),
      dhakaAddress: settings.dhakaAddress.trim().slice(0, 200),
      deliveryDhaka: Math.max(0, Math.min(5000, Number(settings.deliveryDhaka) || 0)),
      deliveryOutside: Math.max(0, Math.min(5000, Number(settings.deliveryOutside) || 0)),
      freeDeliveryMin: Math.max(0, Math.min(100000, Number(settings.freeDeliveryMin) || 0)),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ------------------------------------------------------------------
// Admin Product CRUD + One-Click Seeding
// ------------------------------------------------------------------
export async function upsertProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const safeId = slugifyId(product.id || product.name);
  const path = `products/${safeId}`;
  try {
    const ref = doc(db, 'products', safeId);
    const cleanVariants = product.variants
      .slice(0, 8)
      .filter((v) => v.label.trim().length > 0 && Number(v.price) > 0)
      .map((v) => ({
        label: v.label.trim().slice(0, 40),
        price: Math.max(1, Math.min(500000, Math.round(Number(v.price)))),
        stock: Math.max(0, Math.min(100000, Math.round(Number(v.stock) || 0))),
      }));

    if (cleanVariants.length === 0) {
      cleanVariants.push({
        label: product.unitLabel.trim().slice(0, 40) || '1 pack',
        price: Math.max(1, Math.round(Number(product.basePrice) || 100)),
        stock: Math.max(0, Math.round(Number(product.stock) || 0)),
      });
    }

    const commonFields = {
      name: product.name.trim().slice(0, 120),
      banglaName: (product.banglaName || '').trim().slice(0, 120),
      category: product.category,
      origin: (product.origin || 'Rangpur Orchard').trim().slice(0, 80),
      description: product.description.trim().slice(0, 1200),
      imageUrl: product.imageUrl.trim().slice(0, 500),
      basePrice: Math.max(1, Math.min(500000, Math.round(Number(product.basePrice) || cleanVariants[0].price))),
      comparePrice: Math.max(0, Math.min(500000, Math.round(Number(product.comparePrice) || 0))),
      unitLabel: (product.unitLabel || cleanVariants[0].label).trim().slice(0, 40),
      variants: cleanVariants,
      stock: Math.max(0, Math.min(100000, Math.round(Number(product.stock) || 0))),
      isFeatured: Boolean(product.isFeatured),
      isAvailable: Boolean(product.isAvailable),
      tag: (product.tag || '').trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(ref, {
        id: safeId,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, commonFields);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialCatalogAdmin(): Promise<number> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const item of INITIAL_SEED_PRODUCTS) {
      const ref = doc(db, 'products', item.id);
      batch.set(ref, {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
    const settingsRef = doc(db, 'settings', 'store');
    batch.set(settingsRef, {
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ------------------------------------------------------------------
// Orders (Atomic Batch Create + Public Non-PII Tracking)
// ------------------------------------------------------------------
export async function placeCustomerOrder(input: {
  customerName: string;
  phone: string;
  division: string;
  address: string;
  note: string;
  deliveryZone: 'dhaka' | 'outside';
  items: Order['items'];
  subtotal: number;
  deliveryFee: number;
}): Promise<{ orderCode: string; totalAmount: number }> {
  const orderCode = generateOrderCode();
  const path = `orders/${orderCode}`;
  try {
    const subtotal = Math.round(input.subtotal);
    const deliveryFee = Math.round(input.deliveryFee);
    const totalAmount = subtotal + deliveryFee;
    const itemCount = input.items.reduce((sum, i) => sum + i.quantity, 0);
    const customerUid = auth.currentUser?.uid || 'guest';

    const orderRef = doc(db, 'orders', orderCode);
    const trackingRef = doc(db, 'orderTracking', orderCode);

    const batch = writeBatch(db);
    batch.set(orderRef, {
      id: orderCode,
      orderCode,
      customerUid,
      customerName: input.customerName.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 24),
      division: input.division.trim().slice(0, 40),
      address: input.address.trim().slice(0, 300),
      note: input.note.trim().slice(0, 300),
      deliveryZone: input.deliveryZone,
      paymentMethod: 'cod',
      items: input.items.slice(0, 20),
      subtotal,
      deliveryFee,
      totalAmount,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(trackingRef, {
      orderCode,
      status: 'pending',
      deliveryZone: input.deliveryZone,
      itemCount: Math.max(1, Math.min(200, itemCount)),
      totalAmount,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { orderCode, totalAmount };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupOrderTracking(rawCode: string): Promise<OrderTracking | null> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 4 || code.length > 32) return null;
  const path = `orderTracking/${code}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', code));
    if (!snap.exists()) return null;
    return snap.data() as OrderTracking;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatusAdmin(
  orderCode: string,
  status: OrderStatus,
  note?: string,
): Promise<void> {
  const path = `orders/${orderCode}`;
  try {
    const batch = writeBatch(db);
    const orderUpdate: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof note === 'string') {
      orderUpdate.note = note.trim().slice(0, 300);
    }
    batch.update(doc(db, 'orders', orderCode), orderUpdate);
    batch.update(doc(db, 'orderTracking', orderCode), {
      status,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderAdmin(orderCode: string): Promise<void> {
  const path = `orders/${orderCode}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', orderCode));
    batch.delete(doc(db, 'orderTracking', orderCode));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Corporate Gift Inquiries
// ------------------------------------------------------------------
export async function submitCorporateInquiry(input: {
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  estimatedBoxes: number;
  message: string;
}): Promise<string> {
  const id = `INQ-${Date.now()}`;
  const path = `corporateInquiries/${id}`;
  try {
    await setDoc(doc(db, 'corporateInquiries', id), {
      id,
      companyName: input.companyName.trim().slice(0, 120),
      contactName: input.contactName.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 24),
      email: input.email.trim().slice(0, 120),
      estimatedBoxes: Math.max(1, Math.min(100000, Math.round(Number(input.estimatedBoxes) || 10))),
      message: input.message.trim().slice(0, 800),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCorporateInquiriesAdmin(): Promise<CorporateInquiry[]> {
  const path = 'corporateInquiries';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CorporateInquiry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryStatusAdmin(id: string, status: InquiryStatus): Promise<void> {
  const path = `corporateInquiries/${id}`;
  try {
    await updateDoc(doc(db, 'corporateInquiries', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInquiryAdmin(id: string): Promise<void> {
  const path = `corporateInquiries/${id}`;
  try {
    await deleteDoc(doc(db, 'corporateInquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Admin Role Registry
// ------------------------------------------------------------------
export async function checkIsAdminUser(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (emailVerified && email === 'cse12105014brur@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAdminsList(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminUser(uid: string, email: string, name: string): Promise<void> {
  const cleanUid = uid.trim();
  const path = `admins/${cleanUid}`;
  if (!auth.currentUser) throw new Error('Must be signed in');
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: email.trim().slice(0, 120),
      name: name.trim().slice(0, 100),
      addedBy: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
