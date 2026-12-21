import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  CAFE_IMAGES,
  formatINR,
  formatTimestamp,
  INITIAL_MENU_ITEMS,
  isTodayTimestamp,
  MENU_CATEGORIES,
  type CafeOrder,
  type MenuCategory,
  type MenuItem,
  type OrderStatus,
  type PaymentStatus,
  type Reservation,
  type ReservationStatus,
  type TableSlot,
} from '../lib/types';
import { SafeImage } from './SafeImage';

interface AdminDashboardProps {
  menuItems: MenuItem[];
  onRefreshMenu: () => Promise<void>;
}

type AdminTab = 'menu' | 'reservations' | 'orders';

const STUDIO_PRESET_IMAGES = [
  { label: 'Chai & Cold Brew', url: CAFE_IMAGES.chaiCoffee },
  { label: 'Latte Pour', url: CAFE_IMAGES.about },
  { label: 'Wood-Fired Pizza', url: CAFE_IMAGES.pizza },
  { label: 'Pasta & Snacks', url: CAFE_IMAGES.pastaSnacks },
  { label: 'Saffron Dessert', url: CAFE_IMAGES.dessert },
];

export function AdminDashboard({ menuItems, onRefreshMenu }: AdminDashboardProps) {
  const { user, authReady, isAdmin, authBusy, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<AdminTab>('orders');
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New menu item form state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<MenuCategory>('Coffee & Tea');
  const [newPrice, setNewPrice] = useState('220');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState<string>(CAFE_IMAGES.about);
  const [newIsPopular, setNewIsPopular] = useState(false);
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [addingItem, setAddingItem] = useState(false);

  // Price editing state
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const loadAdminRecords = async () => {
    setLoading(true);
    try {
      const [resSnap, ordersSnap] = await Promise.all([
        getDocs(query(collection(db, 'reservations'), limit(100))),
        getDocs(query(collection(db, 'orders'), limit(100))),
      ]);

      const nextRes: Reservation[] = [];
      resSnap.forEach((d) =>
        nextRes.push({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) })
      );
      nextRes.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );

      const nextOrders: CafeOrder[] = [];
      ordersSnap.forEach((d) =>
        nextOrders.push({ id: d.id, ...(d.data() as Omit<CafeOrder, 'id'>) })
      );
      nextOrders.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );

      setReservations(nextRes);
      setOrders(nextOrders);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminRecords();
    }
  }, [authReady, isAdmin]);

  if (!authReady) {
    return (
      <section className="max-w-5xl mx-auto px-5 md:px-8 py-20 text-center text-sm text-[#5E4738]">
        Checking admin credentials...
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-5 md:px-8 py-20 text-center animate-fade-in">
        <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Owner Access</p>
        <h1 className="font-display text-4xl font-semibold text-[#2B1E16] mb-3">
          Musafir Cafe Admin Panel
        </h1>
        <p className="text-sm text-[#5E4738] mb-8">
          Sign in with your authorized cafe owner Google account to manage menu items, table bookings, and daily orders.
        </p>
        <button
          type="button"
          disabled={authBusy}
          onClick={() => void signInWithGoogle()}
          className="px-7 py-3 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] cursor-pointer disabled:opacity-50"
        >
          {authBusy ? 'Signing in...' : 'Sign In with Google'}
        </button>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto px-5 md:px-8 py-20 text-center animate-fade-in">
        <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Restricted Area</p>
        <h1 className="font-display text-4xl font-semibold text-[#2B1E16] mb-3">
          Admin Access Required
        </h1>
        <p className="text-sm text-[#5E4738] leading-relaxed">
          You are signed in as <strong>{user.email}</strong>, which does not have cafe owner permissions. Please sign in with the owner account.
        </p>
      </section>
    );
  }

  const todaysOrders = orders.filter((o) => isTodayTimestamp(o.createdAt));
  const todaysRevenue = todaysOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const pendingReservations = reservations.filter((r) => r.status === 'Pending').length;

  const handleSeedMenu = async () => {
    setNotice(null);
    setBusyId('seed');
    try {
      for (const item of INITIAL_MENU_ITEMS) {
        const docRef = doc(db, 'menuItems', item.id);
        await setDoc(docRef, {
          name: item.name,
          category: item.category,
          description: item.description,
          price: item.price,
          imageUrl: item.imageUrl,
          isPopular: item.isPopular,
          isVeg: item.isVeg,
          available: item.available,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await onRefreshMenu();
      setNotice('Starter menu saved to Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menuItems');
    } finally {
      setBusyId(null);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setNotice('Image must be under 4 MB.');
      return;
    }

    setUploadingImage(true);
    setNotice(null);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const fileRef = storageRef(storage, `menu-images/${Date.now()}-${safeName}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      setNewImageUrl(url);
      setNotice('Image uploaded to Firebase Storage.');
    } catch {
      setNotice(
        'Firebase Storage upload was blocked. Select a studio photo below or verify Storage rules in Firebase Console.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const priceNum = Number(newPrice);
    if (!newName.trim() || !newDesc.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      setNotice('Please enter a valid item name, description, and price in INR.');
      return;
    }
    setAddingItem(true);
    try {
      const id = `${newName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40)}-${Date.now().toString(36)}`;
      await setDoc(doc(db, 'menuItems', id), {
        name: newName.trim().slice(0, 80),
        category: newCategory,
        description: newDesc.trim().slice(0, 320),
        price: Math.round(priceNum),
        imageUrl: newImageUrl.trim(),
        isPopular: newIsPopular,
        isVeg: newIsVeg,
        available: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewName('');
      setNewDesc('');
      setNewPrice('220');
      setNewIsPopular(false);
      await onRefreshMenu();
      setNotice('Menu item added successfully.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'menuItems');
    } finally {
      setAddingItem(false);
    }
  };

  const handleUpdatePrice = async (item: MenuItem) => {
    const raw = priceDrafts[item.id];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 50000) {
      setNotice('Enter a valid price between ₹1 and ₹50,000.');
      return;
    }
    setBusyId(item.id);
    try {
      await updateDoc(doc(db, 'menuItems', item.id), {
        price: Math.round(parsed),
        updatedAt: serverTimestamp(),
      });
      await onRefreshMenu();
      setNotice(`Updated price for ${item.name}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `menuItems/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    setBusyId(item.id);
    try {
      await updateDoc(doc(db, 'menuItems', item.id), {
        available: !item.available,
        updatedAt: serverTimestamp(),
      });
      await onRefreshMenu();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `menuItems/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMenuItem = async (item: MenuItem) => {
    setBusyId(item.id);
    try {
      await deleteDoc(doc(db, 'menuItems', item.id));
      await onRefreshMenu();
      setNotice(`Removed ${item.name} from the menu.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `menuItems/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateReservationStatus = async (res: Reservation, nextStatus: ReservationStatus) => {
    setBusyId(res.id);
    try {
      const resRef = doc(db, 'reservations', res.id);
      const slotRef = doc(db, 'tableSlots', res.slotKey);

      await runTransaction(db, async (tx) => {
        const slotSnap = await tx.get(slotRef);
        tx.update(resRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });

        if (nextStatus === 'Cancelled' && res.status !== 'Cancelled' && slotSnap.exists()) {
          const slotData = slotSnap.data() as TableSlot;
          if (slotData.bookedTables > 0) {
            tx.update(slotRef, {
              bookedTables: slotData.bookedTables - 1,
              updatedAt: serverTimestamp(),
            });
          }
        }
      });

      setReservations((prev) =>
        prev.map((item) => (item.id === res.id ? { ...item, status: nextStatus } : item))
      );
      setNotice(`Reservation ${res.bookingCode} marked ${nextStatus}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reservations/${res.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateOrder = async (
    order: CafeOrder,
    status: OrderStatus,
    paymentStatus?: PaymentStatus
  ) => {
    setBusyId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status,
        paymentStatus: paymentStatus ?? order.paymentStatus,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((item) =>
          item.id === order.id
            ? { ...item, status, paymentStatus: paymentStatus ?? item.paymentStatus }
            : item
        )
      );
      setNotice(`Order ${order.orderCode} updated to ${status}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-20 animate-fade-in">
      <div className="pb-8 border-b border-[#E4D9C8] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Owner Console</p>
          <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold text-[#2B1E16] leading-tight">
            Admin Dashboard
          </h1>
          <p className="text-sm text-[#5E4738] mt-1">Signed in as {user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminRecords()}
          className="px-5 py-2 border border-[#1D3C34] text-[#1D3C34] text-xs font-medium hover:bg-[#EFE7DA] cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          Refresh Data
        </button>
      </div>

      {/* Daily Overview Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-8 border-b border-[#E4D9C8]">
        <div>
          <p className="text-xs text-[#6E5544]">Today&apos;s Orders</p>
          <p className="font-display text-3xl font-semibold text-[#2B1E16] mt-1 tabular-nums">
            {todaysOrders.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6E5544]">Today&apos;s Revenue</p>
          <p className="font-display text-3xl font-semibold text-[#1D3C34] mt-1 tabular-nums">
            {formatINR(todaysRevenue)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6E5544]">Pending Bookings</p>
          <p className="font-display text-3xl font-semibold text-[#2B1E16] mt-1 tabular-nums">
            {pendingReservations}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6E5544]">Menu Items</p>
          <p className="font-display text-3xl font-semibold text-[#2B1E16] mt-1 tabular-nums">
            {menuItems.length}
          </p>
        </div>
      </div>

      {notice && (
        <div className="mt-6 text-sm text-[#1D3C34] bg-[#F2EBE0] border border-[#DDD1BE] px-4 py-3">
          {notice}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="py-6">
        <div className="inline-flex p-1 bg-[#EFE7DA] border border-[#E4D9C8]">
          {(
            [
              ['orders', `Orders (${orders.length})`],
              ['reservations', `Table Bookings (${reservations.length})`],
              ['menu', `Manage Menu (${menuItems.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === key
                  ? 'bg-[#1D3C34] text-[#FAF7F2]'
                  : 'text-[#5E4738] hover:text-[#2B1E16]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && tab !== 'menu' ? (
        <p className="text-sm text-[#5E4738] py-6">Loading records...</p>
      ) : null}

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="overflow-x-auto border border-[#DDD1BE] bg-[#FAF7F2]">
          {orders.length === 0 ? (
            <p className="p-8 text-sm text-[#5E4738]">No customer orders recorded yet.</p>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F2EBE0] border-b border-[#DDD1BE] text-xs text-[#5E4738]">
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Items</th>
                  <th className="py-3 px-4 font-medium">Total</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA]">
                {orders.map((order) => (
                  <tr key={order.id} className="align-top">
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-xs text-[#1D3C34]">{order.orderCode}</p>
                      <p className="text-xs text-[#6E5544] mt-0.5">{order.orderType}</p>
                      <p className="text-[11px] text-[#8B715E] mt-0.5">
                        {formatTimestamp(order.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#2B1E16]">{order.customerName}</p>
                      <p className="text-xs text-[#6E5544] tabular-nums">{order.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5E4738]">
                      {order.items.map((i, idx) => (
                        <div key={idx}>
                          {i.qty}× {i.name}
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums">
                      {formatINR(order.total)}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={order.paymentStatus}
                        disabled={busyId === order.id}
                        onChange={(e) =>
                          void handleUpdateOrder(
                            order,
                            order.status,
                            e.target.value as PaymentStatus
                          )
                        }
                        className="text-xs px-2 py-1.5 bg-[#FAF7F2] border border-[#D4C6B0]"
                      >
                        <option value="Pay at Counter">Pay at Counter</option>
                        <option value="Pending">Pending</option>
                        <option value="Paid">Paid</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={order.status}
                        disabled={busyId === order.id}
                        onChange={(e) =>
                          void handleUpdateOrder(order, e.target.value as OrderStatus)
                        }
                        className="text-xs px-2 py-1.5 bg-[#FAF7F2] border border-[#D4C6B0]"
                      >
                        <option value="Received">Received</option>
                        <option value="Preparing">Preparing</option>
                        <option value="Ready">Ready</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Reservations Tab */}
      {tab === 'reservations' && (
        <div className="overflow-x-auto border border-[#DDD1BE] bg-[#FAF7F2]">
          {reservations.length === 0 ? (
            <p className="p-8 text-sm text-[#5E4738]">No table reservations yet.</p>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F2EBE0] border-b border-[#DDD1BE] text-xs text-[#5E4738]">
                  <th className="py-3 px-4 font-medium">Booking</th>
                  <th className="py-3 px-4 font-medium">Guest</th>
                  <th className="py-3 px-4 font-medium">Date &amp; Time</th>
                  <th className="py-3 px-4 font-medium">Party</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA]">
                {reservations.map((res) => (
                  <tr key={res.id} className="align-top">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#1D3C34]">
                      {res.bookingCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#2B1E16]">{res.fullName}</p>
                      <p className="text-xs text-[#6E5544] tabular-nums">{res.phone}</p>
                      <p className="text-xs text-[#8B715E]">{res.email}</p>
                      {res.specialRequests && (
                        <p className="text-xs text-[#5E4738] italic mt-1">
                          Note: {res.specialRequests}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      {res.date}
                      <br />
                      <span className="text-xs text-[#6E5544]">{res.time}</span>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">{res.guests}</td>
                    <td className="py-3.5 px-4 font-medium">{res.status}</td>
                    <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                      {res.status !== 'Confirmed' && (
                        <button
                          type="button"
                          disabled={busyId === res.id}
                          onClick={() => void handleUpdateReservationStatus(res, 'Confirmed')}
                          className="text-xs font-medium text-[#1D3C34] hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
                        >
                          Confirm
                        </button>
                      )}
                      {res.status !== 'Cancelled' && (
                        <button
                          type="button"
                          disabled={busyId === res.id}
                          onClick={() => void handleUpdateReservationStatus(res, 'Cancelled')}
                          className="text-xs font-medium text-[#8F2A2A] hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Menu Management Tab */}
      {tab === 'menu' && (
        <div className="space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F2EBE0] border border-[#DDD1BE] p-5">
            <div>
              <p className="text-sm font-medium text-[#2B1E16]">Sync Starter Catalog to Firestore</p>
              <p className="text-xs text-[#5E4738]">
                Populates all 12 curated Musafir Cafe items so edits and price updates persist live.
              </p>
            </div>
            <button
              type="button"
              disabled={busyId === 'seed'}
              onClick={() => void handleSeedMenu()}
              className="px-5 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-xs font-medium hover:bg-[#142B25] cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {busyId === 'seed' ? 'Saving Menu...' : 'Seed Starter Menu'}
            </button>
          </div>

          <form
            onSubmit={(e) => void handleAddMenuItem(e)}
            className="bg-[#FAF7F2] border border-[#DDD1BE] p-6 md:p-8 space-y-5"
          >
            <h2 className="font-display text-2xl font-semibold text-[#2B1E16]">Add Menu Item</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5E4738] mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C6B0] text-sm"
                  placeholder="Cardamom Cold Coffee"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E4738] mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as MenuCategory)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C6B0] text-sm"
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E4738] mb-1">Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C6B0] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E4738] mb-1">Description</label>
              <textarea
                rows={2}
                required
                maxLength={320}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C6B0] text-sm"
                placeholder="Describe tasting notes, ingredients, and serving style..."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-[#5E4738] mb-1">
                  Image URL or Studio Preset
                </label>
                <select
                  value={
                    STUDIO_PRESET_IMAGES.some((p) => p.url === newImageUrl)
                      ? newImageUrl
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') setNewImageUrl(e.target.value);
                  }}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C6B0] text-sm mb-2"
                >
                  {STUDIO_PRESET_IMAGES.map((p) => (
                    <option key={p.label} value={p.url}>
                      Preset: {p.label}
                    </option>
                  ))}
                  <option value="custom">Uploaded / Custom HTTPS URL</option>
                </select>
                <input
                  type="text"
                  maxLength={1000}
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C6B0] text-xs font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#1D3C34] text-[#1D3C34] text-xs font-medium cursor-pointer hover:bg-[#EFE7DA]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload to Storage'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingImage}
                    onChange={(e) => void handleImageUpload(e)}
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[#2B1E16]">
                  <input
                    type="checkbox"
                    checked={newIsVeg}
                    onChange={(e) => setNewIsVeg(e.target.checked)}
                  />
                  Vegetarian
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[#2B1E16]">
                  <input
                    type="checkbox"
                    checked={newIsPopular}
                    onChange={(e) => setNewIsPopular(e.target.checked)}
                  />
                  Featured on Home
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={addingItem || uploadingImage}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{addingItem ? 'Adding Item...' : 'Add to Menu'}</span>
            </button>
          </form>

          <div className="overflow-x-auto border border-[#DDD1BE] bg-[#FAF7F2]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F2EBE0] border-b border-[#DDD1BE] text-xs text-[#5E4738]">
                  <th className="py-3 px-4 font-medium">Dish</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Price (₹)</th>
                  <th className="py-3 px-4 font-medium">Availability</th>
                  <th className="py-3 px-4 font-medium text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA]">
                {menuItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-10 bg-[#EFE7DA] overflow-hidden shrink-0">
                          <SafeImage
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="font-medium text-[#2B1E16]">{item.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6E5544]">{item.category}</td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={priceDrafts[item.id] ?? String(item.price)}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="w-20 px-2 py-1 border border-[#D4C6B0] text-xs tabular-nums bg-[#FAF7F2]"
                        />
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleUpdatePrice(item)}
                          className="text-xs text-[#1D3C34] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleToggleAvailability(item)}
                        className="text-xs font-medium text-[#2B1E16] underline underline-offset-4 cursor-pointer disabled:opacity-50"
                      >
                        {item.available ? 'In Stock' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDeleteMenuItem(item)}
                        className="text-[#8F2A2A] hover:opacity-75 p-1 cursor-pointer disabled:opacity-50"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
