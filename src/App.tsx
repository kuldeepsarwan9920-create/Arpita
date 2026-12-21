import React, { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { MenuView } from './components/MenuView';
import { Navbar } from './components/Navbar';
import { OrdersView } from './components/OrdersView';
import { ReserveView } from './components/ReserveView';
import { AuthProvider } from './lib/auth-context';
import { db } from './lib/firebase';
import {
  FEATURED_REVIEWS,
  INITIAL_MENU_ITEMS,
  type AppView,
  type CartItem,
  type CustomerReview,
  type MenuItem,
} from './lib/types';

const CART_STORAGE_KEY = 'musafir_cafe_cart_v1';
const VALID_VIEWS: AppView[] = ['home', 'menu', 'reserve', 'checkout', 'orders', 'admin'];

function readInitialView(): AppView {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  return VALID_VIEWS.includes(hash as AppView) ? (hash as AppView) : 'home';
}

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function MusafirApp() {
  const [currentView, setCurrentView] = useState<AppView>(readInitialView);
  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_MENU_ITEMS);
  const [menuLoading, setMenuLoading] = useState(true);
  const [reviews, setReviews] = useState<CustomerReview[]>(FEATURED_REVIEWS);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage write failures in private contexts
    }
  }, [cart]);

  useEffect(() => {
    const onHashChange = () => setCurrentView(readInitialView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const fetchMenu = useCallback(async () => {
    setMenuLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'menuItems'), limit(60)));
      if (!snap.empty) {
        const items: MenuItem[] = [];
        snap.forEach((docSnap) =>
          items.push({ id: docSnap.id, ...(docSnap.data() as Omit<MenuItem, 'id'>) })
        );
        setMenuItems(items);
      } else {
        setMenuItems(INITIAL_MENU_ITEMS);
      }
    } catch {
      // Keep curated initial catalog readable if Firestore is unreachable or unseeded
      setMenuItems(INITIAL_MENU_ITEMS);
    } finally {
      setMenuLoading(false);
    }
  }, []);

  const fetchReviews = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'reviews'), limit(12)));
      if (!snap.empty) {
        const live: CustomerReview[] = [];
        snap.forEach((docSnap) =>
          live.push({ id: docSnap.id, ...(docSnap.data() as Omit<CustomerReview, 'id'>) })
        );
        live.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setReviews([...live, ...FEATURED_REVIEWS].slice(0, 6));
      }
    } catch {
      setReviews(FEATURED_REVIEWS);
    }
  }, []);

  useEffect(() => {
    void fetchMenu();
    void fetchReviews();
  }, [fetchMenu, fetchReviews]);

  const handleNavigate = (view: AppView, anchorId?: string) => {
    setCurrentView(view);
    window.location.hash = view === 'home' ? '' : view;
    if (anchorId) {
      window.setTimeout(() => {
        const target = document.getElementById(anchorId);
        target?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, qty: Math.min(25, c.qty + 1) } : c
        );
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          category: item.category,
          price: item.price,
          imageUrl: item.imageUrl,
          qty: 1,
        },
      ];
    });
    showToast(`Added ${item.name} to cart`);
  };

  const handleUpdateQty = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.menuItemId === menuItemId ? { ...c, qty: Math.min(25, c.qty + delta) } : c
        )
        .filter((c) => c.qty > 0)
    );
  };

  const handleRemoveItem = (menuItemId: string) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  };

  const handleClearCart = () => setCart([]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2B1E16]">
      <Navbar
        currentView={currentView}
        cartCount={cartCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            menuItems={menuItems}
            reviews={reviews}
            onNavigate={(view) => handleNavigate(view)}
            onAddToCart={handleAddToCart}
            onReviewAdded={(review) =>
              setReviews((prev) => [review, ...prev].slice(0, 6))
            }
          />
        )}
        {currentView === 'menu' && (
          <MenuView
            menuItems={menuItems}
            loading={menuLoading}
            cart={cart}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
          />
        )}
        {currentView === 'reserve' && (
          <ReserveView onNavigate={(view) => handleNavigate(view)} />
        )}
        {currentView === 'checkout' && (
          <CheckoutView
            cart={cart}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onNavigate={(view) => handleNavigate(view)}
          />
        )}
        {currentView === 'orders' && (
          <OrdersView onNavigate={(view) => handleNavigate(view)} />
        )}
        {currentView === 'admin' && (
          <AdminDashboard menuItems={menuItems} onRefreshMenu={fetchMenu} />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => handleNavigate('checkout')}
        onBrowseMenu={() => handleNavigate('menu')}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#142B25] text-[#FAF7F2] text-xs font-medium shadow-lg border border-[#2D544A] whitespace-nowrap animate-fade-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MusafirApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
