import { useCallback, useEffect, useState } from 'react';
import { CartItem, Product, StoreSettings } from './types';
import { DEFAULT_STORE_SETTINGS, INITIAL_SEED_PRODUCTS } from './data/seedCatalog';
import { fetchAvailableProducts, fetchStoreSettings } from './lib/storeApi';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Storefront } from './components/Storefront';
import { AdminPanel } from './components/admin/AdminPanel';

const CART_STORAGE_KEY = 'pf_cart_v1';

function isAdminPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '/admin' || clean.startsWith('/admin/');
}

function AppContent() {
  const [route, setRoute] = useState<'store' | 'admin'>(() =>
    isAdminPath(window.location.pathname) ? 'admin' : 'store',
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const onPopState = () => {
      setRoute(isAdminPath(window.location.pathname) ? 'admin' : 'store');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const loadStoreData = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const [liveProducts, liveSettings] = await Promise.all([
        fetchAvailableProducts(),
        fetchStoreSettings(),
      ]);
      // Show live Firestore products; if database has not been seeded yet, display starter catalog for browsing
      if (liveProducts.length > 0) {
        setProducts(liveProducts);
      } else {
        setProducts(INITIAL_SEED_PRODUCTS as Product[]);
      }
      setSettings(liveSettings);
    } catch {
      setProducts(INITIAL_SEED_PRODUCTS as Product[]);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  function navigateTo(path: '/' | '/admin') {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path === '/admin' ? 'admin' : 'store');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleAddToCart(
    product: Product,
    variantLabel: string,
    unitPrice: number,
    quantity: number,
  ) {
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.variantLabel === variantLabel,
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: Math.min(20, item.quantity + quantity) } : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          banglaName: product.banglaName,
          imageUrl: product.imageUrl,
          variantLabel,
          unitPrice,
          quantity: Math.min(20, quantity),
        },
      ];
    });
  }

  function handleUpdateCartQty(productId: string, variantLabel: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.variantLabel !== variantLabel) return item;
          return { ...item, quantity: item.quantity + delta };
        })
        .filter((item) => item.quantity > 0),
    );
  }

  function handleRemoveCartItem(productId: string, variantLabel: string) {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantLabel === variantLabel)),
    );
  }

  function handleClearCart() {
    setCart([]);
  }

  if (route === 'admin') {
    return (
      <AdminPanel
        settings={settings}
        onSettingsUpdated={setSettings}
        onProductsUpdated={loadStoreData}
        onNavigateHome={() => navigateTo('/')}
      />
    );
  }

  return (
    <Storefront
      products={products}
      loadingProducts={loadingProducts}
      settings={settings}
      cart={cart}
      onAddToCart={handleAddToCart}
      onUpdateCartQty={handleUpdateCartQty}
      onRemoveCartItem={handleRemoveCartItem}
      onClearCart={handleClearCart}
      onNavigateAdmin={() => navigateTo('/admin')}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
