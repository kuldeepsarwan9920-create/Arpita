import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../lib/auth-context';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatINR,
  formatTimestamp,
  type AppView,
  type CafeOrder,
  type Reservation,
  type TableSlot,
} from '../lib/types';

interface OrdersViewProps {
  onNavigate: (view: AppView) => void;
}

export function OrdersView({ onNavigate }: OrdersViewProps) {
  const { user, authReady, authBusy, signInWithGoogle } = useAuth();
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      setReservations([]);
      return;
    }

    let active = true;
    const loadHistory = async () => {
      setLoading(true);
      try {
        const [ordersSnap, resSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'orders'),
              where('userId', '==', user.uid),
              limit(30)
            )
          ),
          getDocs(
            query(
              collection(db, 'reservations'),
              where('userId', '==', user.uid),
              limit(30)
            )
          ),
        ]);

        if (!active) return;

        const nextOrders: CafeOrder[] = [];
        ordersSnap.forEach((d) =>
          nextOrders.push({ id: d.id, ...(d.data() as Omit<CafeOrder, 'id'>) })
        );
        nextOrders.sort(
          (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
        );

        const nextRes: Reservation[] = [];
        resSnap.forEach((d) =>
          nextRes.push({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) })
        );
        nextRes.sort(
          (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
        );

        setOrders(nextOrders);
        setReservations(nextRes);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadHistory();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const handleCancelReservation = async (res: Reservation) => {
    setActionBusyId(res.id);
    try {
      const resRef = doc(db, 'reservations', res.id);
      const slotRef = doc(db, 'tableSlots', res.slotKey);

      await runTransaction(db, async (tx) => {
        const slotSnap = await tx.get(slotRef);
        tx.update(resRef, {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
        if (slotSnap.exists()) {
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
        prev.map((item) => (item.id === res.id ? { ...item, status: 'Cancelled' } : item))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reservations/${res.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelOrder = async (order: CafeOrder) => {
    setActionBusyId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((item) => (item.id === order.id ? { ...item, status: 'Cancelled' } : item))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  if (!authReady) {
    return (
      <section className="max-w-5xl mx-auto px-5 md:px-8 py-20 text-center text-sm text-[#5E4738]">
        Loading your account...
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-5 md:px-8 py-20 text-center animate-fade-in">
        <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Guest Account</p>
        <h1 className="font-display text-4xl font-semibold text-[#2B1E16] mb-3">
          My Orders &amp; Reservations
        </h1>
        <p className="text-sm text-[#5E4738] mb-8 leading-relaxed">
          Sign in with Google to view your private table bookings, order statuses, and digital receipts.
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

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-20 animate-fade-in space-y-16">
      <div className="pb-6 border-b border-[#E4D9C8] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Guest History</p>
          <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold text-[#2B1E16] leading-tight">
            My Orders &amp; Bookings
          </h1>
          <p className="text-sm text-[#5E4738] mt-1">Signed in as {user.email}</p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onNavigate('reserve')}
            className="px-5 py-2.5 border border-[#1D3C34] text-[#1D3C34] text-xs font-medium hover:bg-[#EFE7DA] cursor-pointer whitespace-nowrap"
          >
            Book Table
          </button>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="px-5 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-xs font-medium hover:bg-[#142B25] cursor-pointer whitespace-nowrap"
          >
            Order Food
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#5E4738]">Fetching your reservations and orders...</p>
      ) : (
        <>
          {/* Table Reservations */}
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#2B1E16] mb-6">
              Table Reservations
            </h2>
            {reservations.length === 0 ? (
              <div className="bg-[#F2EBE0] border border-[#DDD1BE] p-8 text-sm text-[#5E4738]">
                You have no table bookings yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#DDD1BE] bg-[#FAF7F2]">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F2EBE0] border-b border-[#DDD1BE] text-xs text-[#5E4738]">
                      <th className="py-3 px-4 font-medium">Booking ID</th>
                      <th className="py-3 px-4 font-medium">Date &amp; Time</th>
                      <th className="py-3 px-4 font-medium">Guests</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA]">
                    {reservations.map((res) => (
                      <tr key={res.id}>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#1D3C34]">
                          {res.bookingCode}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums">
                          {res.date} · {res.time}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums">{res.guests}</td>
                        <td className="py-3.5 px-4 font-medium text-[#2B1E16]">{res.status}</td>
                        <td className="py-3.5 px-4 text-right">
                          {res.status !== 'Cancelled' ? (
                            <button
                              type="button"
                              disabled={actionBusyId === res.id}
                              onClick={() => void handleCancelReservation(res)}
                              className="text-xs text-[#8F2A2A] hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
                            >
                              {actionBusyId === res.id ? 'Cancelling...' : 'Cancel'}
                            </button>
                          ) : (
                            <span className="text-xs text-[#8B715E]">Closed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Orders */}
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#2B1E16] mb-6">
              Food Orders
            </h2>
            {orders.length === 0 ? (
              <div className="bg-[#F2EBE0] border border-[#DDD1BE] p-8 text-sm text-[#5E4738]">
                You have not placed any food orders yet.
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-[#FAF7F2] border border-[#DDD1BE] p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EFE7DA]">
                      <div>
                        <p className="font-mono text-xs text-[#1D3C34]">{order.orderCode}</p>
                        <p className="text-xs text-[#6E5544] mt-1">
                          {order.orderType} · {formatTimestamp(order.createdAt)} · {order.paymentStatus}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-[#2B1E16] tabular-nums">
                          {formatINR(order.total)}
                        </p>
                        <p className="text-xs text-[#1D3C34] font-medium mt-0.5">{order.status}</p>
                      </div>
                    </div>
                    <ul className="py-3 text-sm text-[#5E4738] space-y-1">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between gap-4 tabular-nums">
                          <span>
                            {item.qty} × {item.name}
                          </span>
                          <span>{formatINR(item.price * item.qty)}</span>
                        </li>
                      ))}
                    </ul>
                    {order.status === 'Received' && (
                      <div className="pt-3 border-t border-[#EFE7DA] flex justify-end">
                        <button
                          type="button"
                          disabled={actionBusyId === order.id}
                          onClick={() => void handleCancelOrder(order)}
                          className="text-xs text-[#8F2A2A] hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
                        >
                          {actionBusyId === order.id ? 'Cancelling...' : 'Cancel Order'}
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
