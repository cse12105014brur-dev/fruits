import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowLeft,
  Briefcase,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AdminUser,
  CATEGORY_LABELS,
  CorporateInquiry,
  InquiryStatus,
  OWNER_ADMIN_EMAIL,
  ORDER_STATUS_META,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
} from '../../types';
import { auth, googleProvider } from '../../lib/firebase';
import {
  addAdminUser,
  checkIsAdminUser,
  deleteInquiryAdmin,
  deleteOrderAdmin,
  deleteProductAdmin,
  fetchAdminsList,
  fetchAllProductsAdmin,
  fetchCorporateInquiriesAdmin,
  fetchOrdersAdmin,
  removeAdminUser,
  saveStoreSettings,
  seedInitialCatalogAdmin,
  updateInquiryStatusAdmin,
  updateOrderStatusAdmin,
  upsertProduct,
} from '../../lib/storeApi';
import { SafeImage } from '../SafeImage';
import { ProductFormModal } from './ProductFormModal';

interface AdminPanelProps {
  settings: StoreSettings;
  onSettingsUpdated: (next: StoreSettings) => void;
  onProductsUpdated: () => void;
  onNavigateHome: () => void;
}

type AdminSection = 'overview' | 'products' | 'orders' | 'corporate' | 'settings';

const NAV_ITEMS: { key: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'orders', label: 'Orders', icon: ShoppingCart },
  { key: 'corporate', label: 'Corporate', icon: Briefcase },
  { key: 'settings', label: 'Settings', icon: Settings },
];

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminPanel({
  settings,
  onSettingsUpdated,
  onProductsUpdated,
  onNavigateHome,
}: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'setup'>('signin');
  const [emailInput, setEmailInput] = useState<string>(OWNER_ADMIN_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<CorporateInquiry[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [notice, setNotice] = useState('');

  // Product management state
  const [productSearch, setProductSearch] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Order management state
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // Settings draft
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin access management
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const ok = await checkIsAdminUser(
          currentUser.uid,
          currentUser.email,
          currentUser.emailVerified,
        );
        setIsAdmin(ok);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadAllAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [prods, ords, inqs, adms] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchOrdersAdmin(),
        fetchCorporateInquiriesAdmin(),
        fetchAdminsList(),
      ]);
      setProducts(prods);
      setOrders(ords);
      setInquiries(inqs);
      setAdmins(adms);
    } catch {
      showNotice('Some records could not be loaded. Try refreshing.');
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAllAdminData();
    }
  }, [authReady, isAdmin, loadAllAdminData]);

  function showNotice(msg: string) {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2800);
  }

  async function handleGoogleSignIn() {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      const host = window.location.hostname;
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${host}" is not authorized in Firebase Auth. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.',
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in popup was closed before completing login. Please try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google sign-in provider is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.',
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google sign-in. Check your internet connection.');
      } else {
        setAuthError(
          code
            ? `Google sign-in failed (${code}). Please try again.`
            : 'Google sign-in failed. Please allow popups and try again.',
        );
      }
    } finally {
      setSigningIn(false);
    }
  }

  function mapEmailAuthError(error: unknown): string {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication → Sign-in method → Email/Password.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Incorrect email or password. If you have not created a password yet, switch to "Set Password".';
    }
    if (code === 'auth/user-not-found') {
      return 'No password account found for this email. Switch to "Set Password" to create it.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account already exists with this email. Switch to "Sign In" or click "Forgot Password".';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/unauthorized-domain') {
      return `Domain "${window.location.hostname}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (code === 'auth/network-request-failed') {
      return 'Network error while connecting to Firebase Auth. Check your internet connection.';
    }
    return code ? `Authentication failed (${code}).` : 'Authentication failed. Please try again.';
  }

  async function handleEmailPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !passwordInput) {
      setAuthError('Please enter both your email and password.');
      return;
    }
    setSigningIn(true);
    try {
      if (authMode === 'setup') {
        if (passwordInput.length < 6) {
          setAuthError('Password must be at least 6 characters long.');
          setSigningIn(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
        if (!cred.user.emailVerified) {
          try {
            await sendEmailVerification(cred.user);
            setAuthNotice(
              `Verification email sent to ${cleanEmail}. Open the link in your inbox, then click "I've Verified".`,
            );
          } catch {
            setAuthNotice('Account created. Click "Send Verification Email" below to verify your address.');
          }
        }
        setPasswordInput('');
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
        setPasswordInput('');
      }
    } catch (error) {
      setAuthError(mapEmailAuthError(error));
    } finally {
      setSigningIn(false);
    }
  }

  async function handlePasswordReset() {
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = emailInput.trim();
    if (!cleanEmail) {
      setAuthError('Enter your email address above first.');
      return;
    }
    setSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setAuthNotice(`Password reset link sent to ${cleanEmail}. Check your inbox or spam folder.`);
    } catch (error) {
      setAuthError(mapEmailAuthError(error));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleResendVerification() {
    if (!user) return;
    setAuthError('');
    setAuthNotice('');
    setVerifying(true);
    try {
      await sendEmailVerification(user);
      setAuthNotice(`Verification email sent to ${user.email}. Check your inbox and spam folder.`);
    } catch (error) {
      setAuthError(mapEmailAuthError(error));
    } finally {
      setVerifying(false);
    }
  }

  async function handleCheckVerified() {
    if (!user) return;
    setAuthError('');
    setAuthNotice('');
    setVerifying(true);
    try {
      await user.reload();
      const refreshed = auth.currentUser;
      if (refreshed) {
        await refreshed.getIdToken(true);
        setUser(refreshed);
        const ok = await checkIsAdminUser(
          refreshed.uid,
          refreshed.email,
          refreshed.emailVerified,
        );
        setIsAdmin(ok);
        if (!refreshed.emailVerified) {
          setAuthError('Email is still not verified yet. Please click the link inside your inbox first.');
        }
      }
    } catch (error) {
      setAuthError(mapEmailAuthError(error));
    } finally {
      setVerifying(false);
    }
  }

  async function handleSeedCatalog() {
    setSeeding(true);
    try {
      const count = await seedInitialCatalogAdmin();
      await loadAllAdminData();
      onProductsUpdated();
      showNotice(`Loaded ${count} orchard products and default store settings.`);
    } catch {
      showNotice('Could not load default catalog.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleSaveProduct(
    product: Omit<Product, 'createdAt' | 'updatedAt'>,
    isNew: boolean,
  ) {
    await upsertProduct(product, isNew);
    await loadAllAdminData();
    onProductsUpdated();
    showNotice(isNew ? `Created ${product.name}.` : `Updated ${product.name}.`);
  }

  async function handleDeleteProduct(productId: string) {
    try {
      await deleteProductAdmin(productId);
      setConfirmDeleteProductId(null);
      await loadAllAdminData();
      onProductsUpdated();
      showNotice('Product removed from catalog.');
    } catch {
      showNotice('Could not delete product.');
    }
  }

  async function handleOrderStatusChange(orderCode: string, status: OrderStatus) {
    try {
      await updateOrderStatusAdmin(orderCode, status);
      setOrders((prev) => prev.map((o) => (o.orderCode === orderCode ? { ...o, status } : o)));
      if (selectedOrder?.orderCode === orderCode) {
        setSelectedOrder({ ...selectedOrder, status });
      }
      showNotice(`Order ${orderCode} marked as ${ORDER_STATUS_META[status].label}.`);
    } catch {
      showNotice('Failed to update order status.');
    }
  }

  async function handleDeleteOrder(orderCode: string) {
    try {
      await deleteOrderAdmin(orderCode);
      setConfirmDeleteOrderId(null);
      if (selectedOrder?.orderCode === orderCode) setSelectedOrder(null);
      setOrders((prev) => prev.filter((o) => o.orderCode !== orderCode));
      showNotice(`Deleted order ${orderCode}.`);
    } catch {
      showNotice('Could not delete order.');
    }
  }

  async function handleInquiryStatus(id: string, status: InquiryStatus) {
    try {
      await updateInquiryStatusAdmin(id, status);
      setInquiries((prev) => prev.map((inq) => (inq.id === id ? { ...inq, status } : inq)));
      showNotice(`Inquiry marked as ${status}.`);
    } catch {
      showNotice('Could not update inquiry status.');
    }
  }

  async function handleDeleteInquiry(id: string) {
    try {
      await deleteInquiryAdmin(id);
      setInquiries((prev) => prev.filter((inq) => inq.id !== id));
      showNotice('Inquiry deleted.');
    } catch {
      showNotice('Could not delete inquiry.');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveStoreSettings(draftSettings);
      onSettingsUpdated(draftSettings);
      showNotice('Store settings saved.');
    } catch {
      showNotice('Could not save store settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim() || !newAdminName.trim()) return;
    setAddingAdmin(true);
    try {
      await addAdminUser(newAdminUid, newAdminEmail, newAdminName);
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      await loadAllAdminData();
      showNotice('Admin access granted.');
    } catch {
      showNotice('Could not add admin user.');
    } finally {
      setAddingAdmin(false);
    }
  }

  async function handleRemoveAdmin(uid: string) {
    try {
      await removeAdminUser(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      showNotice('Admin access revoked.');
    } catch {
      showNotice('Only the primary owner can remove admins.');
    }
  }

  // Computed metrics
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    [orders],
  );
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;

  const statusChartData = useMemo(() => {
    return ORDER_STATUSES.filter((s) => s !== 'cancelled').map((status) => ({
      name: ORDER_STATUS_META[status].label,
      count: orders.filter((o) => o.status === status).length,
    }));
  }, [orders]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.banglaName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F5F2] flex items-center justify-center p-6">
        <p className="text-sm text-[#5F6560]">Checking admin session...</p>
      </div>
    );
  }

  // Unauthenticated / Unverified / Unauthorized Gate
  if (!user || !isAdmin) {
    const needsVerification = Boolean(user && !user.emailVerified);
    return (
      <div className="min-h-screen bg-[#F4F5F2] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#E2E4DE] p-8">
          <p className="text-xs font-medium text-[#1B4332] mb-2">Premium Fruits · /admin</p>
          <h1 className="font-display text-2xl font-semibold text-[#181A18]">
            {needsVerification
              ? 'Verify Your Admin Email'
              : user
                ? 'Admin Access Required'
                : 'Store Admin Sign In'}
          </h1>
          <p className="text-sm text-[#5F6560] mt-2 leading-relaxed">
            {needsVerification
              ? `You are signed in as ${user?.email}. Verify your email link to unlock full database permissions.`
              : user
                ? `Signed in as ${user.email}, which is not authorized for this admin console.`
                : 'Sign in with your admin email and password to manage products, orders, and store settings.'}
          </p>

          {authError ? (
            <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 p-3 leading-relaxed">
              {authError}
            </p>
          ) : null}

          {authNotice ? (
            <p className="mt-4 text-xs text-[#1B4332] bg-[#E8F3EC] border border-[#B7D7C5] p-3 leading-relaxed">
              {authNotice}
            </p>
          ) : null}

          {!user ? (
            <div className="mt-6">
              <div className="grid grid-cols-2 p-1 bg-[#F4F5F2] border border-[#E2E4DE] mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError('');
                    setAuthNotice('');
                  }}
                  className={`h-9 text-xs font-medium transition-colors cursor-pointer ${
                    authMode === 'signin'
                      ? 'bg-white text-[#181A18] border border-[#E2E4DE]'
                      : 'text-[#5F6560] hover:text-[#181A18]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('setup');
                    setAuthError('');
                    setAuthNotice('');
                  }}
                  className={`h-9 text-xs font-medium transition-colors cursor-pointer ${
                    authMode === 'setup'
                      ? 'bg-white text-[#181A18] border border-[#E2E4DE]'
                      : 'text-[#5F6560] hover:text-[#181A18]'
                  }`}
                >
                  Set Password
                </button>
              </div>

              <form onSubmit={handleEmailPasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-medium text-[#474D47] mb-1.5">
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="cse12105014brur@gmail.com"
                    className="w-full h-11 px-3.5 text-sm border border-[#D4D7D0] bg-white focus:border-[#1B4332] outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="admin-password" className="text-xs font-medium text-[#474D47]">
                      {authMode === 'setup' ? 'Create Password (min 6 chars)' : 'Password'}
                    </label>
                    {authMode === 'signin' ? (
                      <button
                        type="button"
                        onClick={handlePasswordReset}
                        disabled={signingIn}
                        className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    ) : null}
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'setup' ? 'new-password' : 'current-password'}
                      required
                      minLength={6}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={authMode === 'setup' ? 'Choose a strong password' : 'Enter your password'}
                      className="w-full h-11 pl-3.5 pr-10 text-sm border border-[#D4D7D0] bg-white focus:border-[#1B4332] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F6560] hover:text-[#181A18] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full h-11 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {signingIn
                    ? authMode === 'setup'
                      ? 'Creating Admin Account...'
                      : 'Signing In...'
                    : authMode === 'setup'
                      ? 'Create Password & Verify'
                      : 'Sign In to Admin Panel'}
                </button>
              </form>

              <div className="relative my-5">
                <div className="border-t border-[#E2E4DE]" />
                <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-white px-3 text-xs text-[#5F6560]">
                  or
                </span>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full h-10 text-xs font-medium text-[#181A18] bg-white border border-[#D4D7D0] hover:bg-[#F4F5F2] disabled:opacity-60 transition-colors cursor-pointer"
              >
                Continue with Google
              </button>
            </div>
          ) : needsVerification ? (
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleCheckVerified}
                disabled={verifying}
                className="w-full h-11 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {verifying ? 'Checking...' : "I've Verified — Enter Admin Panel"}
              </button>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={verifying}
                className="w-full h-10 text-xs font-medium text-[#1B4332] border border-[#1B4332] hover:bg-[#F2F7F4] disabled:opacity-60 transition-colors cursor-pointer"
              >
                Send Verification Email Again
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full h-10 text-xs font-medium text-[#5F6560] hover:text-[#181A18] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full h-11 text-sm font-medium text-white bg-[#181A18] hover:bg-[#2A2D2A] transition-colors cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onNavigateHome}
            className="mt-3 w-full h-10 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#5F6560] hover:text-[#181A18] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Storefront</span>
          </button>
        </div>
      </div>
    );
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.key === section)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F4F5F2] text-[#181A18] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-white border-r border-[#E2E4DE] min-h-screen sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E2E4DE]">
          <span className="font-display text-lg font-semibold text-[#181A18] whitespace-nowrap">
            {settings.storeName}
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`w-full h-10 px-3 flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'text-[#474D47] hover:bg-[#F4F5F2] hover:text-[#181A18]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {key === 'orders' && pendingOrdersCount > 0 ? (
                  <span className={`font-mono text-xs tabular-nums ${active ? 'text-white' : 'text-[#C87D1A]'}`}>
                    {pendingOrdersCount}
                  </span>
                ) : null}
                {key === 'corporate' && newInquiriesCount > 0 ? (
                  <span className={`font-mono text-xs tabular-nums ${active ? 'text-white' : 'text-[#C87D1A]'}`}>
                    {newInquiriesCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E4DE] space-y-2">
          <p className="text-xs text-[#5F6560] truncate" title={user.email || ''}>
            {user.email}
          </p>
          <button
            type="button"
            onClick={onNavigateHome}
            className="w-full h-9 px-3 flex items-center gap-2 text-xs font-medium text-[#181A18] border border-[#E2E4DE] hover:bg-[#F4F5F2] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full h-9 px-3 flex items-center gap-2 text-xs font-medium text-[#5F6560] hover:text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/45 flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-64 bg-white h-full border-r border-[#E2E4DE] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E4DE]">
              <span className="font-display text-lg font-semibold">{settings.storeName}</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="w-9 h-9 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSection(key);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full h-10 px-3 flex items-center gap-2.5 text-sm font-medium cursor-pointer ${
                    section === key ? 'bg-[#1B4332] text-white' : 'text-[#474D47] hover:bg-[#F4F5F2]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-[#E2E4DE] space-y-2">
              <button
                type="button"
                onClick={onNavigateHome}
                className="w-full h-9 px-3 flex items-center gap-2 text-xs font-medium border border-[#E2E4DE] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>View Storefront</span>
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full h-9 px-3 flex items-center gap-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E4DE] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 flex items-center justify-center border border-[#E2E4DE] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#5F6560]">Admin</span>
              <span className="text-[#BFC4BC]">/</span>
              <span className="font-semibold text-[#181A18]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAllAdminData}
              disabled={loadingData}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#181A18] border border-[#D4D7D0] hover:bg-[#F4F5F2] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {section === 'products' ? (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#1B4332] hover:bg-[#143326] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            ) : null}
          </div>
        </header>

        {notice ? (
          <div className="mx-4 sm:mx-8 mt-4 px-4 py-2.5 text-xs font-medium bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C5]">
            {notice}
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full">
          {/* ---------------- OVERVIEW ---------------- */}
          {section === 'overview' ? (
            <div className="space-y-6">
              {products.length === 0 && !loadingData ? (
                <div className="bg-white border border-[#E2E4DE] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#181A18]">
                      Your live catalog is currently empty
                    </h2>
                    <p className="text-sm text-[#5F6560] mt-1">
                      Load the 8 starter orchard products (Katimon Mango, Dragon Fruit, Medjool Dates, Malta, Jaggery, and Combo) into Firestore in one click.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSeedCatalog}
                    disabled={seeding}
                    className="h-10 px-5 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {seeding ? 'Loading Catalog...' : 'Load Starter Catalog'}
                  </button>
                </div>
              ) : null}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2E4DE] p-5">
                  <p className="text-xs text-[#5F6560]">Total Sales (Non-Cancelled)</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-2">
                    ৳{totalRevenue.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E4DE] p-5">
                  <p className="text-xs text-[#5F6560]">Total Orders</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-2">
                    {orders.length}
                  </p>
                  <p className="text-xs text-[#C87D1A] mt-1 tabular-nums">
                    {pendingOrdersCount} pending
                  </p>
                </div>
                <div className="bg-white border border-[#E2E4DE] p-5">
                  <p className="text-xs text-[#5F6560]">Catalog Products</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-2">
                    {products.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E4DE] p-5">
                  <p className="text-xs text-[#5F6560]">Corporate Leads</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#181A18] mt-2">
                    {inquiries.length}
                  </p>
                  <p className="text-xs text-[#1B4332] mt-1 tabular-nums">
                    {newInquiriesCount} new
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-white border border-[#E2E4DE] p-6">
                  <h2 className="text-sm font-semibold text-[#181A18] mb-4">Orders by Stage</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statusChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ECEEE8" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5F6560' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#5F6560' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            border: '1px solid #E2E4DE',
                            borderRadius: 0,
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" fill="#1B4332" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white border border-[#E2E4DE] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold text-[#181A18]">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => setSection('orders')}
                      className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  {orders.length === 0 ? (
                    <p className="text-sm text-[#5F6560] py-12 text-center">
                      No orders placed yet. Orders submitted from the storefront appear here live.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-[#E2E4DE] text-xs text-[#5F6560] text-left">
                            <th className="py-2 font-medium">Order</th>
                            <th className="py-2 font-medium">Customer</th>
                            <th className="py-2 font-medium text-right">Total</th>
                            <th className="py-2 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F1EC]">
                          {orders.slice(0, 6).map((o) => (
                            <tr
                              key={o.orderCode}
                              onClick={() => {
                                setSelectedOrder(o);
                                setSection('orders');
                              }}
                              className="hover:bg-[#FAFBF9] cursor-pointer"
                            >
                              <td className="py-2.5 font-mono text-xs">{o.orderCode}</td>
                              <td className="py-2.5 truncate max-w-[140px]">{o.customerName}</td>
                              <td className="py-2.5 font-mono tabular-nums text-right">
                                ৳{o.totalAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 text-right text-xs text-[#474D47]">
                                {ORDER_STATUS_META[o.status]?.label}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {/* ---------------- PRODUCTS ---------------- */}
          {section === 'products' ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-[#787F79] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search products..."
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E4DE] focus:border-[#1B4332] outline-none"
                  />
                </div>
                {products.length === 0 ? (
                  <button
                    type="button"
                    onClick={handleSeedCatalog}
                    disabled={seeding}
                    className="h-10 px-4 text-xs font-medium text-[#1B4332] border border-[#1B4332] bg-white hover:bg-[#F2F7F4] cursor-pointer whitespace-nowrap"
                  >
                    {seeding ? 'Loading...' : 'Load Starter Catalog'}
                  </button>
                ) : null}
              </div>

              <div className="bg-white border border-[#E2E4DE] overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E4DE] text-xs text-[#5F6560] text-left bg-[#FAFBF9]">
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Base Price</th>
                      <th className="py-3 px-4 font-medium text-right">Stock</th>
                      <th className="py-3 px-4 font-medium">Visibility</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE8]">
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 px-4 text-center text-sm text-[#5F6560]">
                          No products found. Click Add Product or Load Starter Catalog.
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAFBF9]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <SafeImage
                                src={p.imageUrl}
                                alt={p.name}
                                className="w-12 h-9 object-cover bg-[#EFEEEA] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-[#181A18] truncate">{p.name}</p>
                                <p className="text-xs text-[#5F6560] truncate">
                                  {p.origin} · {p.variants.length} variant{p.variants.length === 1 ? '' : 's'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#474D47] whitespace-nowrap">
                            {CATEGORY_LABELS[p.category]?.en || p.category}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            ৳{p.basePrice.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {p.stock}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {p.isAvailable ? 'Visible' : 'Hidden'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setProductModalOpen(true);
                                }}
                                aria-label={`Edit ${p.name}`}
                                className="p-1.5 text-[#474D47] hover:text-[#1B4332] hover:bg-[#F2F7F4] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {confirmDeleteProductId === p.id ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(p.id)}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 cursor-pointer"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProductId(p.id)}
                                  aria-label={`Delete ${p.name}`}
                                  className="p-1.5 text-[#8A908A] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* ---------------- ORDERS ---------------- */}
          {section === 'orders' ? (
            <div className="space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(['all', ...ORDER_STATUSES] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        orderFilter === st
                          ? 'bg-[#1B4332] text-white'
                          : 'bg-white border border-[#E2E4DE] text-[#474D47] hover:text-[#181A18]'
                      }`}
                    >
                      {st === 'all' ? 'All' : ORDER_STATUS_META[st].label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full lg:w-72">
                  <Search className="w-4 h-4 text-[#787F79] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Order code, name, or phone..."
                    className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#E2E4DE] focus:border-[#1B4332] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className={`${selectedOrder ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white border border-[#E2E4DE] overflow-x-auto`}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E4DE] text-xs text-[#5F6560] text-left bg-[#FAFBF9]">
                        <th className="py-3 px-4 font-medium">Order Code</th>
                        <th className="py-3 px-4 font-medium">Customer</th>
                        <th className="py-3 px-4 font-medium">Division</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEEE8]">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 px-4 text-center text-sm text-[#5F6560]">
                            No orders match the current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((o) => {
                          const active = selectedOrder?.orderCode === o.orderCode;
                          return (
                            <tr
                              key={o.orderCode}
                              onClick={() => setSelectedOrder(o)}
                              className={`cursor-pointer ${active ? 'bg-[#F2F7F4]' : 'hover:bg-[#FAFBF9]'}`}
                            >
                              <td className="py-3 px-4 font-mono text-xs font-medium">{o.orderCode}</td>
                              <td className="py-3 px-4">
                                <p className="font-medium text-[#181A18]">{o.customerName}</p>
                                <p className="text-xs font-mono text-[#5F6560]">{o.phone}</p>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#474D47]">{o.division}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                ৳{o.totalAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                                <select
                                  value={o.status}
                                  onChange={(e) =>
                                    handleOrderStatusChange(o.orderCode, e.target.value as OrderStatus)
                                  }
                                  className="h-8 px-2 text-xs border border-[#D4D7D0] bg-white focus:border-[#1B4332] outline-none"
                                >
                                  {ORDER_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {ORDER_STATUS_META[st].label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {selectedOrder ? (
                  <div className="xl:col-span-5 bg-white border border-[#E2E4DE] p-6 space-y-5">
                    <div className="flex items-start justify-between gap-2 pb-4 border-b border-[#E2E4DE]">
                      <div>
                        <p className="font-mono text-base font-semibold text-[#181A18]">
                          {selectedOrder.orderCode}
                        </p>
                        <p className="text-xs text-[#5F6560] mt-0.5">
                          Cash on Delivery · {selectedOrder.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(null)}
                        aria-label="Close details"
                        className="w-8 h-8 flex items-center justify-center hover:bg-[#F4F5F2] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-2 text-sm">
                      <p className="font-medium text-[#181A18]">{selectedOrder.customerName}</p>
                      <p className="font-mono text-xs text-[#474D47]">{selectedOrder.phone}</p>
                      <p className="text-xs text-[#474D47] leading-relaxed">
                        {selectedOrder.address}, {selectedOrder.division}
                      </p>
                      {selectedOrder.note ? (
                        <p className="text-xs text-[#5F6560] pt-1">Note: {selectedOrder.note}</p>
                      ) : null}
                    </div>

                    <div className="pt-4 border-t border-[#E2E4DE] space-y-2">
                      <p className="text-xs font-medium text-[#5F6560]">Order Items</p>
                      <ul className="divide-y divide-[#F0F1EC] text-sm">
                        {selectedOrder.items.map((item, idx) => (
                          <li key={idx} className="py-2 flex justify-between gap-3">
                            <span className="min-w-0 truncate">
                              {item.name} ({item.variantLabel}) × {item.quantity}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              ৳{item.lineTotal.toLocaleString('en-IN')}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-3 border-t border-[#E2E4DE] space-y-1 text-xs">
                        <div className="flex justify-between text-[#5F6560]">
                          <span>Subtotal</span>
                          <span className="font-mono tabular-nums">৳{selectedOrder.subtotal.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[#5F6560]">
                          <span>Delivery Fee</span>
                          <span className="font-mono tabular-nums">৳{selectedOrder.deliveryFee.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold text-[#181A18] pt-1">
                          <span>Total</span>
                          <span className="font-mono tabular-nums">৳{selectedOrder.totalAmount.toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#E2E4DE] flex items-center justify-between gap-3">
                      <select
                        value={selectedOrder.status}
                        onChange={(e) =>
                          handleOrderStatusChange(selectedOrder.orderCode, e.target.value as OrderStatus)
                        }
                        className="flex-1 h-10 px-3 text-sm border border-[#D4D7D0] bg-white focus:border-[#1B4332] outline-none"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            Status: {ORDER_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>

                      {confirmDeleteOrderId === selectedOrder.orderCode ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteOrder(selectedOrder.orderCode)}
                          className="h-10 px-4 text-xs font-medium text-white bg-red-700 hover:bg-red-800 cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(selectedOrder.orderCode)}
                          aria-label="Delete order"
                          className="h-10 px-3 border border-[#E2E4DE] text-[#8A908A] hover:text-red-700 hover:border-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* ---------------- CORPORATE ---------------- */}
          {section === 'corporate' ? (
            <div className="bg-white border border-[#E2E4DE] overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E4DE] text-xs text-[#5F6560] text-left bg-[#FAFBF9]">
                    <th className="py-3 px-4 font-medium">Company</th>
                    <th className="py-3 px-4 font-medium">Contact</th>
                    <th className="py-3 px-4 font-medium text-right">Est. Boxes</th>
                    <th className="py-3 px-4 font-medium">Message</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE8]">
                  {inquiries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 px-4 text-center text-sm text-[#5F6560]">
                        No corporate gift inquiries yet.
                      </td>
                    </tr>
                  ) : (
                    inquiries.map((inq) => (
                      <tr key={inq.id} className="hover:bg-[#FAFBF9] align-top">
                        <td className="py-3 px-4 font-medium text-[#181A18]">{inq.companyName}</td>
                        <td className="py-3 px-4">
                          <p>{inq.contactName}</p>
                          <p className="text-xs font-mono text-[#5F6560]">{inq.phone}</p>
                          {inq.email ? <p className="text-xs text-[#5F6560]">{inq.email}</p> : null}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {inq.estimatedBoxes}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#474D47] max-w-xs">{inq.message}</td>
                        <td className="py-3 px-4">
                          <select
                            value={inq.status}
                            onChange={(e) =>
                              handleInquiryStatus(inq.id, e.target.value as InquiryStatus)
                            }
                            className="h-8 px-2 text-xs border border-[#D4D7D0] bg-white outline-none"
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="closed">Closed</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteInquiry(inq.id)}
                            aria-label="Delete inquiry"
                            className="p-1.5 text-[#8A908A] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* ---------------- SETTINGS & ACCESS ---------------- */}
          {section === 'settings' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-7 bg-white border border-[#E2E4DE] p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-semibold text-[#181A18] pb-3 border-b border-[#E2E4DE]">
                  Storefront & Delivery Settings
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">Store Name</label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={draftSettings.storeName}
                      onChange={(e) => setDraftSettings({ ...draftSettings, storeName: e.target.value })}
                      className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">Email</label>
                    <input
                      type="email"
                      required
                      maxLength={120}
                      value={draftSettings.email}
                      onChange={(e) => setDraftSettings({ ...draftSettings, email: e.target.value })}
                      className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#474D47] mb-1">Hero Tagline</label>
                  <input
                    type="text"
                    maxLength={180}
                    value={draftSettings.tagline}
                    onChange={(e) => setDraftSettings({ ...draftSettings, tagline: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#474D47]">Top Announcement Banner</label>
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftSettings.showAnnouncement}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, showAnnouncement: e.target.checked })
                        }
                        className="accent-[#1B4332]"
                      />
                      <span>Visible</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={180}
                    value={draftSettings.announcementText}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, announcementText: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">Helpline</label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={draftSettings.helpline}
                      onChange={(e) => setDraftSettings({ ...draftSettings, helpline: e.target.value })}
                      className="w-full h-10 px-3 text-sm font-mono border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">WhatsApp</label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={draftSettings.whatsapp}
                      onChange={(e) => setDraftSettings({ ...draftSettings, whatsapp: e.target.value })}
                      className="w-full h-10 px-3 text-sm font-mono border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">Dhaka Fee (৳)</label>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={draftSettings.deliveryDhaka}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, deliveryDhaka: Number(e.target.value) || 0 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">Outside Fee (৳)</label>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={draftSettings.deliveryOutside}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, deliveryOutside: Number(e.target.value) || 0 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#474D47] mb-1">Free Delivery Min (৳)</label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={draftSettings.freeDeliveryMin}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, freeDeliveryMin: Number(e.target.value) || 0 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#474D47] mb-1">Rangpur Head Office</label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={draftSettings.rangpurAddress}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, rangpurAddress: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#474D47] mb-1">Dhaka Warehouse</label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={draftSettings.dhakaAddress}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, dhakaAddress: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="h-10 px-6 text-sm font-medium text-white bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Store Settings'}
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5 bg-white border border-[#E2E4DE] p-6 space-y-5">
                <h2 className="font-display text-xl font-semibold text-[#181A18] pb-3 border-b border-[#E2E4DE]">
                  Admin Access
                </h2>

                <div className="text-xs text-[#5F6560] space-y-1">
                  <p>Primary Owner (Always Enabled)</p>
                  <p className="font-mono text-[#181A18]">{OWNER_ADMIN_EMAIL}</p>
                </div>

                {admins.length > 0 ? (
                  <ul className="divide-y divide-[#ECEEE8] text-sm">
                    {admins.map((adm) => (
                      <li key={adm.uid} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{adm.name}</p>
                          <p className="text-xs text-[#5F6560] truncate">{adm.email}</p>
                        </div>
                        {user.email === OWNER_ADMIN_EMAIL ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(adm.uid)}
                            className="text-xs text-red-700 hover:underline shrink-0 cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <form onSubmit={handleAddAdmin} className="space-y-3 pt-3 border-t border-[#E2E4DE]">
                  <p className="text-xs font-medium text-[#474D47]">Add Additional Admin by UID</p>
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    className="w-full h-9 px-3 text-xs font-mono border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full h-9 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Google Email Address"
                    className="w-full h-9 px-3 text-sm border border-[#D4D7D0] focus:border-[#1B4332] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={addingAdmin}
                    className="w-full h-9 text-xs font-medium text-[#1B4332] border border-[#1B4332] hover:bg-[#F2F7F4] cursor-pointer"
                  >
                    {addingAdmin ? 'Adding...' : 'Grant Admin Access'}
                  </button>
                </form>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
      />
    </div>
  );
}
