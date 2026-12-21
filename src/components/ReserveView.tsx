import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { CalendarDays, CheckCircle2, Clock, Users } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BOOKING_TIME_SLOTS,
  buildSlotKey,
  CAFE_IMAGES,
  DATE_PATTERN,
  EMAIL_PATTERN,
  generateCode,
  getTodayISO,
  MAX_TABLES_PER_SLOT,
  PHONE_PATTERN,
  type AppView,
  type TableSlot,
} from '../lib/types';
import { SafeImage } from './SafeImage';

interface ReserveViewProps {
  onNavigate: (view: AppView) => void;
}

interface ConfirmedBooking {
  bookingCode: string;
  date: string;
  time: string;
  guests: number;
  fullName: string;
}

export function ReserveView({ onNavigate }: ReserveViewProps) {
  const { user, signInWithGoogle, authBusy } = useAuth();
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState<string>(BOOKING_TIME_SLOTS[5]);
  const [guests, setGuests] = useState(2);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  const [slotsMap, setSlotsMap] = useState<Record<string, TableSlot>>({});
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  useEffect(() => {
    if (user) {
      if (!fullName && user.displayName) setFullName(user.displayName);
      if (!email && user.email) setEmail(user.email);
    }
  }, [user, fullName, email]);

  useEffect(() => {
    if (!DATE_PATTERN.test(date)) return;
    let active = true;
    const loadSlots = async () => {
      setSlotsLoading(true);
      try {
        const q = query(
          collection(db, 'tableSlots'),
          where('date', '==', date),
          limit(24)
        );
        const snap = await getDocs(q);
        if (!active) return;
        const map: Record<string, TableSlot> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data() as TableSlot;
          map[docSnap.id] = data;
        });
        setSlotsMap(map);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'tableSlots');
      } finally {
        if (active) setSlotsLoading(false);
      }
    };
    void loadSlots();
    return () => {
      active = false;
    };
  }, [date]);

  const getSlotRemaining = (slotTime: string): number => {
    const key = buildSlotKey(date, slotTime);
    const slot = slotsMap[key];
    if (!slot) return MAX_TABLES_PER_SLOT;
    return Math.max(0, (slot.maxTables || MAX_TABLES_PER_SLOT) - (slot.bookedTables || 0));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const activeUser = user ?? (await signInWithGoogle());
    if (!activeUser) {
      setErrorMsg('Please sign in with Google to confirm and track your reservation.');
      return;
    }

    if (!DATE_PATTERN.test(date)) {
      setErrorMsg('Please select a valid reservation date.');
      return;
    }
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();
    const cleanNotes = specialRequests.trim().slice(0, 300);

    if (cleanName.length < 2 || cleanName.length > 80) {
      setErrorMsg('Please enter your full name (2 to 80 characters).');
      return;
    }
    if (!PHONE_PATTERN.test(cleanPhone)) {
      setErrorMsg('Please enter a valid mobile number (8 to 18 digits).');
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 120) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    const slotKey = buildSlotKey(date, time);
    if (getSlotRemaining(time) <= 0) {
      setErrorMsg('This time slot is fully booked. Please select another time.');
      return;
    }

    setSubmitting(true);
    try {
      const bookingCode = generateCode('MSF');
      const reservationRef = doc(collection(db, 'reservations'));
      const slotRef = doc(db, 'tableSlots', slotKey);

      let nextBookedCount = 1;

      await runTransaction(db, async (tx) => {
        const slotSnap = await tx.get(slotRef);
        if (slotSnap.exists()) {
          const existing = slotSnap.data() as TableSlot;
          const maxTables = existing.maxTables || MAX_TABLES_PER_SLOT;
          if (existing.bookedTables >= maxTables) {
            throw new Error('SLOT_FULL');
          }
          nextBookedCount = existing.bookedTables + 1;
          tx.update(slotRef, {
            bookedTables: nextBookedCount,
            updatedAt: serverTimestamp(),
          });
        } else {
          nextBookedCount = 1;
          tx.set(slotRef, {
            slotKey,
            date,
            time,
            bookedTables: 1,
            maxTables: MAX_TABLES_PER_SLOT,
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(reservationRef, {
          bookingCode,
          userId: activeUser.uid,
          slotKey,
          date,
          time,
          guests,
          fullName: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          specialRequests: cleanNotes,
          status: 'Pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      setSlotsMap((prev) => ({
        ...prev,
        [slotKey]: {
          slotKey,
          date,
          time,
          bookedTables: nextBookedCount,
          maxTables: MAX_TABLES_PER_SLOT,
        },
      }));

      setConfirmed({
        bookingCode,
        date,
        time,
        guests,
        fullName: cleanName,
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'SLOT_FULL') {
        setErrorMsg('That time slot was just filled. Please choose another available slot.');
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, 'reservations');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <section className="max-w-2xl mx-auto px-5 md:px-8 py-16 md:py-24 animate-fade-in">
        <div className="bg-[#F2EBE0] border border-[#DDD1BE] p-8 md:p-12 text-center">
          <CheckCircle2 className="w-11 h-11 text-[#1D3C34] mx-auto mb-4" strokeWidth={1.5} />
          <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">
            Reservation Request Saved
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#2B1E16] mb-3">
            We look forward to hosting you
          </h1>
          <p className="text-sm text-[#5E4738] max-w-md mx-auto mb-8">
            Your table request for {confirmed.fullName} has been recorded. Our host team will confirm it shortly.
          </p>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-y border-[#DDD1BE] text-left mb-8">
            <div>
              <dt className="text-xs text-[#6E5544]">Booking ID</dt>
              <dd className="font-mono text-sm font-medium text-[#1D3C34] mt-1">
                {confirmed.bookingCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E5544]">Date</dt>
              <dd className="text-sm font-medium text-[#2B1E16] mt-1 tabular-nums">
                {confirmed.date}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E5544]">Time</dt>
              <dd className="text-sm font-medium text-[#2B1E16] mt-1 tabular-nums">
                {confirmed.time}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E5544]">Guests</dt>
              <dd className="text-sm font-medium text-[#2B1E16] mt-1 tabular-nums">
                {confirmed.guests} {confirmed.guests === 1 ? 'Guest' : 'Guests'}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="px-6 py-3 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors cursor-pointer"
            >
              View My Reservations
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                setSpecialRequests('');
              }}
              className="px-6 py-3 border border-[#1D3C34] text-[#1D3C34] text-sm font-medium hover:bg-[#EAE0D0] transition-colors cursor-pointer"
            >
              Book Another Table
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-20 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
        <div className="lg:col-span-5 flex flex-col">
          <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Table Reservations</p>
          <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold text-[#2B1E16] leading-tight">
            Reserve Your Table
          </h1>
          <p className="text-sm text-[#5E4738] mt-3 leading-relaxed">
            Each time slot holds {MAX_TABLES_PER_SLOT} reservable tables to keep the cafe calm and unhurried. Availability updates live to prevent double bookings.
          </p>

          <div className="mt-8 overflow-hidden bg-[#EFE7DA] flex-1 min-h-[260px]">
            <SafeImage
              src={CAFE_IMAGES.hero}
              alt="Deep green banquette tables inside Musafir Cafe"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="mt-4 text-xs text-[#6E5544] space-y-1">
            <p>412, 12th Main Road, Indiranagar, Bengaluru</p>
            <p className="tabular-nums">Reservations Desk · +91 80 4128 7790</p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 bg-[#F2EBE0] border border-[#DDD1BE] p-6 md:p-10 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="res-date" className="flex items-center gap-1.5 text-xs font-medium text-[#5E4738] mb-2">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Select Date</span>
              </label>
              <input
                id="res-date"
                type="date"
                min={getTodayISO()}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] tabular-nums focus:outline-none focus:border-[#1D3C34]"
              />
            </div>

            <div>
              <label htmlFor="res-guests" className="flex items-center gap-1.5 text-xs font-medium text-[#5E4738] mb-2">
                <Users className="w-3.5 h-3.5" />
                <span>Number of Guests</span>
              </label>
              <select
                id="res-guests"
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[#5E4738]">
                <Clock className="w-3.5 h-3.5" />
                <span>Select Time Slot</span>
              </span>
              {slotsLoading && (
                <span className="text-xs text-[#8B715E]">Checking availability...</span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {BOOKING_TIME_SLOTS.map((slotTime) => {
                const remaining = getSlotRemaining(slotTime);
                const full = remaining <= 0;
                const selected = time === slotTime && !full;
                return (
                  <button
                    key={slotTime}
                    type="button"
                    disabled={full}
                    onClick={() => setTime(slotTime)}
                    className={`px-3 py-2.5 text-left border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                      selected
                        ? 'bg-[#1D3C34] text-[#FAF7F2] border-[#1D3C34]'
                        : 'bg-[#FAF7F2] text-[#2B1E16] border-[#D4C6B0] hover:border-[#1D3C34]'
                    }`}
                  >
                    <span className="block text-sm font-medium tabular-nums">{slotTime}</span>
                    <span
                      className={`block text-[11px] mt-0.5 tabular-nums ${
                        selected ? 'text-[#DCE4DF]' : full ? 'text-[#9A2E2E]' : 'text-[#6E5544]'
                      }`}
                    >
                      {full ? 'Fully booked' : `${remaining} tables left`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#DDD1BE]">
            <div>
              <label htmlFor="res-name" className="block text-xs font-medium text-[#5E4738] mb-1.5">
                Full Name
              </label>
              <input
                id="res-name"
                type="text"
                required
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
              />
            </div>

            <div>
              <label htmlFor="res-phone" className="block text-xs font-medium text-[#5E4738] mb-1.5">
                Mobile Number
              </label>
              <input
                id="res-phone"
                type="tel"
                required
                maxLength={18}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] tabular-nums focus:outline-none focus:border-[#1D3C34]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="res-email" className="block text-xs font-medium text-[#5E4738] mb-1.5">
              Email Address
            </label>
            <input
              id="res-email"
              type="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="priya@example.com"
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
            />
          </div>

          <div>
            <label htmlFor="res-notes" className="block text-xs font-medium text-[#5E4738] mb-1.5">
              Special Requests (optional)
            </label>
            <textarea
              id="res-notes"
              rows={2}
              maxLength={300}
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              placeholder="Window booth, birthday note, high chair, Jain preparation..."
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
            />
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
              ? 'Confirming Reservation...'
              : !user
                ? 'Sign In & Confirm Reservation'
                : 'Confirm Table Reservation'}
          </button>

          {!user && (
            <p className="text-xs text-[#6E5544] text-center">
              Google Sign-In keeps your reservation details private and lets you track or cancel anytime.
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
