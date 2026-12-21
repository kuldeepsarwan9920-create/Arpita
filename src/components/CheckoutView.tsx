import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, CreditCard, Minus, Plus, Store, Trash2 } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  EMAIL_PATTERN,
  formatINR,
  generateCode,
  GST_RATE,
  PHONE_PATTERN,
  type AppView,
  type CartItem,
  type OrderType,
  type PaymentMethod,
} from '../lib/types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

interface CheckoutViewProps {
  cart: CartItem[];
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onRemoveItem: (menuItemId: string) => void;
  onClearCart: () => void;
  onNavigate: (view: AppView) => void;
}

interface ConfirmedOrder {
  orderCode: string;
  orderType: OrderType;
  total: number;
  paymentStatus: string;
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutView({
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onNavigate,
}: CheckoutViewProps) {
  const { user, signInWithGoogle, authBusy } = useAuth();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('Pickup');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pay at Counter');

  const [razorpayConfigured, setRazorpayConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedOrder | null>(null);

  useEffect(() => {
    if (user) {
      if (!customerName && user.displayName) setCustomerName(user.displayName);
      if (!email && user.email) setEmail(user.email);
    }
  }, [user, customerName, email]);

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (active) {
          const isCfg = Boolean(data.configured);
          setRazorpayConfigured(isCfg);
          if (isCfg) setPaymentMethod('Razorpay');
        }
      })
      .catch(() => {
        if (active) setRazorpayConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const tax = Math.round(subtotal * GST_RATE);
  const total = subtotal + tax;

  const persistOrder = async (args: {
    userId: string;
    orderCode: string;
    method: PaymentMethod;
    paymentStatus: 'Paid' | 'Pay at Counter';
    razorpayOrderId: string;
    razorpayPaymentId: string;
  }) => {
    const cleanItems = cart.slice(0, 20).map((item) => ({
      menuItemId: item.menuItemId,
      name: item.name.slice(0, 80),
      price: item.price,
      qty: Math.min(25, Math.max(1, item.qty)),
    }));

    const orderDoc = {
      orderCode: args.orderCode,
      userId: args.userId,
      customerName: customerName.trim().slice(0, 80),
      phone: phone.trim().slice(0, 18),
      email: email.trim().slice(0, 120),
      orderType,
      notes: notes.trim().slice(0, 300),
      items: cleanItems,
      subtotal,
      tax,
      total,
      paymentMethod: args.method,
      paymentStatus: args.paymentStatus,
      razorpayOrderId: args.razorpayOrderId,
      razorpayPaymentId: args.razorpayPaymentId,
      status: 'Received',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await addDoc(collection(db, 'orders'), orderDoc);
      onClearCart();
      setConfirmed({
        orderCode: args.orderCode,
        orderType,
        total,
        paymentStatus: args.paymentStatus,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'orders');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (cart.length === 0) {
      setErrorMsg('Your cart is empty. Add items from the menu first.');
      return;
    }

    const activeUser = user ?? (await signInWithGoogle());
    if (!activeUser) {
      setErrorMsg('Please sign in with Google to place and track your order.');
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!PHONE_PATTERN.test(phone.trim())) {
      setErrorMsg('Please enter a valid mobile number (8 to 18 digits).');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    const orderCode = generateCode('ORD');

    if (paymentMethod === 'Pay at Counter') {
      setSubmitting(true);
      try {
        await persistOrder({
          userId: activeUser.uid,
          orderCode,
          method: 'Pay at Counter',
          paymentStatus: 'Pay at Counter',
          razorpayOrderId: '',
          razorpayPaymentId: '',
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Online payment flow via Razorpay + server HMAC verification
    setSubmitting(true);
    try {
      const createRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInRupees: total,
          receipt: orderCode,
          notes: { orderType, cafe: 'Musafir Cafe' },
        }),
      });

      const createPayload = (await createRes.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        error?: string;
      };

      if (!createRes.ok || !createPayload.id || !createPayload.keyId) {
        setErrorMsg(
          createPayload.error ||
            'Razorpay is not configured yet. Please select Pay at Counter to complete your order.'
        );
        setSubmitting(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setErrorMsg('Could not load Razorpay Checkout. Please check your connection or pay at counter.');
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: createPayload.keyId,
        amount: createPayload.amount,
        currency: createPayload.currency || 'INR',
        name: 'Musafir Cafe',
        description: `${orderType} Order ${orderCode}`,
        order_id: createPayload.id,
        prefill: {
          name: customerName.trim(),
          email: email.trim(),
          contact: phone.trim(),
        },
        theme: { color: '#1D3C34' },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyPayload = (await verifyRes.json()) as {
              verified?: boolean;
              error?: string;
            };
            if (!verifyRes.ok || !verifyPayload.verified) {
              setErrorMsg(verifyPayload.error || 'Payment verification failed.');
              setSubmitting(false);
              return;
            }
            await persistOrder({
              userId: activeUser.uid,
              orderCode,
              method: 'Razorpay',
              paymentStatus: 'Paid',
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
            });
          } catch {
            setErrorMsg('Network error while verifying payment. Please contact the cafe.');
          } finally {
            setSubmitting(false);
          }
        },
      });
      rzp.open();
    } catch {
      setErrorMsg('Unable to start Razorpay Checkout. Please try again or pay at counter.');
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <section className="max-w-2xl mx-auto px-5 md:px-8 py-16 md:py-24 animate-fade-in">
        <div className="bg-[#F2EBE0] border border-[#DDD1BE] p-8 md:p-12 text-center">
          <CheckCircle2 className="w-11 h-11 text-[#1D3C34] mx-auto mb-4" strokeWidth={1.5} />
          <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">
            Order Confirmed
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#2B1E16] mb-3">
            Your order is in our kitchen
          </h1>
          <p className="text-sm text-[#5E4738] max-w-md mx-auto mb-8">
            Fresh preparation takes roughly 15–20 minutes. Track live updates from My Orders anytime.
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-y border-[#DDD1BE] text-left mb-8">
            <div>
              <dt className="text-xs text-[#6E5544]">Order ID</dt>
              <dd className="font-mono text-sm font-medium text-[#1D3C34] mt-1">
                {confirmed.orderCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E5544]">Service</dt>
              <dd className="text-sm font-medium text-[#2B1E16] mt-1">{confirmed.orderType}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E5544]">Payment</dt>
              <dd className="text-sm font-medium text-[#2B1E16] mt-1">{confirmed.paymentStatus}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E5544]">Total</dt>
              <dd className="text-sm font-semibold text-[#2B1E16] mt-1 tabular-nums">
                {formatINR(confirmed.total)}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="px-6 py-3 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] cursor-pointer"
            >
              Track My Orders
            </button>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="px-6 py-3 border border-[#1D3C34] text-[#1D3C34] text-sm font-medium hover:bg-[#EAE0D0] cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (cart.length === 0) {
    return (
      <section className="max-w-2xl mx-auto px-5 md:px-8 py-20 text-center animate-fade-in">
        <h1 className="font-display text-4xl font-semibold text-[#2B1E16] mb-3">
          Your order bag is empty
        </h1>
        <p className="text-sm text-[#5E4738] mb-8">
          Add coffee, snacks, pizza, or desserts from our digital menu before checking out.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className="px-7 py-3 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] cursor-pointer"
        >
          Explore Menu
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-20 animate-fade-in">
      <div className="mb-10 pb-6 border-b border-[#E4D9C8]">
        <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Online Checkout</p>
        <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold text-[#2B1E16] leading-tight">
          Complete Your Order
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <form onSubmit={(e) => void handlePlaceOrder(e)} className="lg:col-span-7 space-y-6">
          <div>
            <span className="block text-xs font-medium text-[#5E4738] mb-2">Service Type</span>
            <div className="grid grid-cols-2 gap-3">
              {(['Pickup', 'Dine-In'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={`py-3 px-4 border text-sm font-medium transition-colors cursor-pointer ${
                    orderType === type
                      ? 'bg-[#1D3C34] text-[#FAF7F2] border-[#1D3C34]'
                      : 'bg-[#FAF7F2] text-[#2B1E16] border-[#D4C6B0] hover:border-[#1D3C34]'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="co-name" className="block text-xs font-medium text-[#5E4738] mb-1.5">
                Full Name
              </label>
              <input
                id="co-name"
                type="text"
                required
                maxLength={80}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
                placeholder="Aarav Nair"
              />
            </div>
            <div>
              <label htmlFor="co-phone" className="block text-xs font-medium text-[#5E4738] mb-1.5">
                Mobile Number
              </label>
              <input
                id="co-phone"
                type="tel"
                required
                maxLength={18}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] tabular-nums focus:outline-none focus:border-[#1D3C34]"
                placeholder="+91 98765 43210"
              />
            </div>
          </div>

          <div>
            <label htmlFor="co-email" className="block text-xs font-medium text-[#5E4738] mb-1.5">
              Email Address
            </label>
            <input
              id="co-email"
              type="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
              placeholder="aarav@example.com"
            />
          </div>

          <div>
            <label htmlFor="co-notes" className="block text-xs font-medium text-[#5E4738] mb-1.5">
              Kitchen Notes (optional)
            </label>
            <textarea
              id="co-notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
              placeholder="Less sugar, extra cutlery, table number if seated..."
            />
          </div>

          <div className="pt-4 border-t border-[#E4D9C8] space-y-3">
            <span className="block text-xs font-medium text-[#5E4738]">Payment Method</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('Razorpay')}
                className={`p-4 border text-left transition-colors cursor-pointer ${
                  paymentMethod === 'Razorpay'
                    ? 'bg-[#1D3C34] text-[#FAF7F2] border-[#1D3C34]'
                    : 'bg-[#FAF7F2] text-[#2B1E16] border-[#D4C6B0] hover:border-[#1D3C34]'
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <CreditCard className="w-4 h-4" />
                  <span>Pay Online (Razorpay)</span>
                </span>
                <span
                  className={`block text-xs mt-1 ${
                    paymentMethod === 'Razorpay' ? 'text-[#DCE4DF]' : 'text-[#6E5544]'
                  }`}
                >
                  UPI, Cards, Net Banking
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('Pay at Counter')}
                className={`p-4 border text-left transition-colors cursor-pointer ${
                  paymentMethod === 'Pay at Counter'
                    ? 'bg-[#1D3C34] text-[#FAF7F2] border-[#1D3C34]'
                    : 'bg-[#FAF7F2] text-[#2B1E16] border-[#D4C6B0] hover:border-[#1D3C34]'
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Store className="w-4 h-4" />
                  <span>Pay at Counter</span>
                </span>
                <span
                  className={`block text-xs mt-1 ${
                    paymentMethod === 'Pay at Counter' ? 'text-[#DCE4DF]' : 'text-[#6E5544]'
                  }`}
                >
                  Pay on pickup or table bill
                </span>
              </button>
            </div>

            {paymentMethod === 'Razorpay' && razorpayConfigured === false && (
              <p className="text-xs text-[#6E5544] bg-[#F2EBE0] border border-[#DDD1BE] px-4 py-3 leading-relaxed">
                Razorpay live keys are not yet configured in server environment secrets (<code className="font-mono">RAZORPAY_KEY_ID</code> &amp; <code className="font-mono">RAZORPAY_KEY_SECRET</code>). Switch to <strong>Pay at Counter</strong> to place this order now, or add your keys in Settings → Secrets to accept online payments.
              </p>
            )}
          </div>

          {errorMsg && (
            <p className="text-sm text-[#8F2A2A] bg-[#FAF0EE] border border-[#DFC0BA] px-4 py-3">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || authBusy}
            className="w-full py-3.5 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Processing Order...'
              : !user
                ? `Sign In & Place Order (${formatINR(total)})`
                : paymentMethod === 'Razorpay'
                  ? `Pay ${formatINR(total)} with Razorpay`
                  : `Confirm Order (${formatINR(total)})`}
          </button>
        </form>

        <aside className="lg:col-span-5">
          <div className="bg-[#F2EBE0] border border-[#DDD1BE] p-6 md:p-8 sticky top-24">
            <h2 className="font-display text-2xl font-semibold text-[#2B1E16] mb-5">
              Order Summary
            </h2>
            <ul className="divide-y divide-[#DDD1BE] mb-6">
              {cart.map((item) => (
                <li key={item.menuItemId} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#2B1E16] truncate">{item.name}</p>
                    <p className="text-xs text-[#6E5544] tabular-nums">{formatINR(item.price)} each</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center border border-[#D4C6B0] bg-[#FAF7F2]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.menuItemId, -1)}
                        className="w-7 h-7 flex items-center justify-center hover:bg-[#EFE7DA] cursor-pointer"
                        aria-label={`Decrease ${item.name}`}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-medium tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.menuItemId, 1)}
                        className="w-7 h-7 flex items-center justify-center hover:bg-[#EFE7DA] cursor-pointer"
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-medium text-[#2B1E16] tabular-nums w-14 text-right">
                      {formatINR(item.price * item.qty)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.menuItemId)}
                      className="text-[#8B715E] hover:text-[#9A2E2E] cursor-pointer p-0.5"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 text-sm border-t border-[#DDD1BE] pt-4">
              <div className="flex justify-between text-[#5E4738]">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatINR(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#5E4738]">
                <dt>GST (5%)</dt>
                <dd className="tabular-nums">{formatINR(tax)}</dd>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#2B1E16] pt-3 border-t border-[#DDD1BE]">
                <dt>Total Bill</dt>
                <dd className="tabular-nums">{formatINR(total)}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}
