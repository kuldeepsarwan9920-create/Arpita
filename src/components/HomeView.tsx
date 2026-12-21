import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ArrowRight, Clock, Mail, MapPin, Phone, Plus, Star } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CAFE_IMAGES,
  formatINR,
  type AppView,
  type CustomerReview,
  type MenuItem,
} from '../lib/types';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  menuItems: MenuItem[];
  reviews: CustomerReview[];
  onNavigate: (view: AppView) => void;
  onAddToCart: (item: MenuItem) => void;
  onReviewAdded: (review: CustomerReview) => void;
}

export function HomeView({
  menuItems,
  reviews,
  onNavigate,
  onAddToCart,
  onReviewAdded,
}: HomeViewProps) {
  const { user, signInWithGoogle, authBusy } = useAuth();
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContext, setReviewContext] = useState('Cafe Visit · Indiranagar');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  const popularDishes = menuItems
    .filter((item) => item.isPopular && item.available)
    .slice(0, 6);

  const displayDishes =
    popularDishes.length >= 3
      ? popularDishes
      : menuItems.filter((item) => item.available).slice(0, 6);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMessage(null);
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const trimmed = reviewComment.trim();
    if (trimmed.length < 8 || trimmed.length > 320) {
      setReviewMessage('Please share between 8 and 320 characters about your visit.');
      return;
    }

    setReviewSubmitting(true);
    try {
      const payload = {
        userId: user.uid,
        authorName: (user.displayName || 'Cafe Guest').slice(0, 60),
        visitContext: (reviewContext.trim() || 'Cafe Visit').slice(0, 60),
        rating: reviewRating,
        comment: trimmed,
        createdAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'reviews'), payload);
      onReviewAdded({
        id: ref.id,
        userId: user.uid,
        authorName: payload.authorName,
        visitContext: payload.visitContext,
        rating: payload.rating,
        comment: payload.comment,
      });
      setReviewComment('');
      setShowReviewForm(false);
      setReviewMessage('Thank you for sharing your note with Musafir Cafe.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative min-h-[78vh] md:min-h-[82vh] flex items-end overflow-hidden bg-[#1D1510]">
        <SafeImage
          src={CAFE_IMAGES.hero}
          alt="Warm sunlit interior of Musafir Cafe with forest green velvet seating, cane chairs, brass lanterns, and terracotta arches"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#16100C]/90 via-[#16100C]/45 to-[#16100C]/20"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-6xl mx-auto w-full px-5 md:px-8 pb-16 md:pb-24 pt-28">
          <div className="max-w-2xl animate-fade-in">
            <p className="text-xs md:text-sm text-[#E5D3B3] tracking-wide mb-4">
              Indiranagar, Bengaluru · Open Daily 8 AM – 11 PM
            </p>
            <h1 className="font-display text-[clamp(2.85rem,6vw,5rem)] font-semibold leading-[1.03] text-[#FAF7F2] tracking-tight text-balance">
              Musafir Cafe
            </h1>
            <p className="font-display italic text-[clamp(1.35rem,2.6vw,2rem)] text-[#EADBC2] mt-3 leading-snug">
              Har Safar Ka Ek Khoobsurat Thikana
            </p>
            <p className="text-sm md:text-base text-[#E6DDD0]/90 mt-5 max-w-lg leading-relaxed">
              Slow-poured single-estate coffee, kulhad masala chai, and wood-fired sourdough plates under warm brass light.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('reserve')}
                className="px-7 py-3.5 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                Book Your Table
              </button>
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-[#FAF7F2]/70 text-[#FAF7F2] text-sm font-medium hover:bg-[#FAF7F2]/10 transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Explore Our Menu</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. About Our Cafe */}
      <section id="about" className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          <div className="lg:col-span-6 overflow-hidden bg-[#EFE7DA]">
            <SafeImage
              src={CAFE_IMAGES.about}
              alt="Barista pouring latte art on a warm walnut counter beside green zellige tiles and cardamom pods"
              className="w-full h-full min-h-[340px] object-cover"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-3">About Our Cafe</p>
              <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold text-[#2B1E16] leading-[1.1] text-balance">
                A quiet sanctuary built for travellers, readers, and late-evening tables.
              </h2>
              <p className="text-[15px] text-[#5E4738] leading-relaxed mt-6">
                Named for the wanderer in all of us, Musafir Cafe brings together the warmth of an Indian chai house and the precision of a modern roastery. Every cup begins with washed Arabica beans from Chikmagalur or whole-spice Assam tea simmered fresh to order.
              </p>
              <p className="text-[15px] text-[#5E4738] leading-relaxed mt-4">
                Settle into deep green velvet booths with a book, share a blistered tandoori paneer pizza over long stories, or place a pickup order for your drive home.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-[#E4D9C8] grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="font-display text-2xl font-semibold text-[#1D3C34] tabular-nums">100%</p>
                <p className="text-xs text-[#5E4738] mt-1">Single-estate Indian Arabica</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#1D3C34] tabular-nums">48 hrs</p>
                <p className="text-xs text-[#5E4738] mt-1">Naturally fermented sourdough</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#1D3C34] tabular-nums">8 AM</p>
                <p className="text-xs text-[#5E4738] mt-1">Fresh bakes &amp; first pour daily</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Popular Dishes */}
      <section className="bg-[#F2EBE0] border-y border-[#E4D9C8] py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-3">Signature Plates</p>
              <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold text-[#2B1E16] leading-tight">
                Popular Dishes &amp; Pours
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#1D3C34] border-b border-[#1D3C34] pb-1 hover:text-[#142B25] cursor-pointer whitespace-nowrap self-start md:self-auto"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {displayDishes.map((item) => (
              <article key={item.id} className="group flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-[#E6DAC7] mb-4">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    fallbackLabel={item.name}
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-[#6E5544] mb-1.5">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-2xl font-semibold text-[#2B1E16] leading-snug">
                    {item.name}
                  </h3>
                  <span className="text-[15px] font-semibold text-[#1D3C34] tabular-nums shrink-0">
                    {formatINR(item.price)}
                  </span>
                </div>
                <p className="text-sm text-[#5E4738] leading-relaxed mt-2 flex-1">
                  {item.description}
                </p>
                <button
                  type="button"
                  onClick={() => onAddToCart(item)}
                  className="mt-5 self-start inline-flex items-center gap-2 px-5 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-xs font-medium hover:bg-[#142B25] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to Cart</span>
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Customer Reviews */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-3">Guestbook</p>
            <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold text-[#2B1E16] leading-tight">
              Words From Our Guests
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setReviewMessage(null);
              setShowReviewForm((prev) => !prev);
            }}
            className="text-sm font-medium text-[#1D3C34] border-b border-[#1D3C34] pb-1 hover:text-[#142B25] cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            {showReviewForm ? 'Close Form' : 'Write a Review'}
          </button>
        </div>

        {reviewMessage && (
          <p className="mb-8 text-sm text-[#1D3C34] bg-[#EFE7DA] px-4 py-3 border border-[#DDD1BE]">
            {reviewMessage}
          </p>
        )}

        {showReviewForm && (
          <form
            onSubmit={(e) => void handleSubmitReview(e)}
            className="mb-12 bg-[#F2EBE0] border border-[#DDD1BE] p-6 md:p-8 max-w-2xl space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-display text-2xl font-semibold text-[#2B1E16]">
                Share your visit
              </p>
              <div className="flex items-center gap-1" role="group" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= reviewRating
                          ? 'fill-[#9C7A46] text-[#9C7A46]'
                          : 'text-[#BFAEA0]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="review-context" className="block text-xs font-medium text-[#5E4738] mb-1.5">
                Occasion / Visit note
              </label>
              <input
                id="review-context"
                type="text"
                maxLength={60}
                value={reviewContext}
                onChange={(e) => setReviewContext(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
                placeholder="Evening Coffee · Indiranagar"
              />
            </div>
            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium text-[#5E4738] mb-1.5">
                Your Review
              </label>
              <textarea
                id="review-comment"
                rows={3}
                maxLength={320}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] focus:outline-none focus:border-[#1D3C34]"
                placeholder="Tell future guests what you ordered and how you found the cafe."
              />
            </div>
            <button
              type="submit"
              disabled={reviewSubmitting || authBusy}
              className="px-6 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors cursor-pointer disabled:opacity-50"
            >
              {!user ? 'Sign In & Post Review' : reviewSubmitting ? 'Posting...' : 'Post Review'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12">
          {reviews.slice(0, 6).map((review) => (
            <blockquote
              key={review.id}
              className="border-t border-[#D4C6B0] pt-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-0.5 mb-4" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < review.rating ? 'fill-[#9C7A46] text-[#9C7A46]' : 'text-[#D4C6B0]'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[15px] text-[#2B1E16] leading-relaxed">
                  &ldquo;{review.comment}&rdquo;
                </p>
              </div>
              <footer className="mt-6 pt-4">
                <p className="text-sm font-semibold text-[#2B1E16]">{review.authorName}</p>
                <p className="text-xs text-[#6E5544] mt-0.5">{review.visitContext}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* 5. Opening Hours, Location & Booking Band */}
      <section id="visit" className="bg-[#1D3C34] text-[#FAF7F2] py-20 md:py-24">
        <div className="max-w-6xl mx-auto px-5 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#D5C3A5] tracking-wide mb-3">Visit Musafir Cafe</p>
            <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-tight text-balance">
              Save a table for your next stop.
            </h2>
            <p className="text-sm text-[#DCE4DF] mt-4 leading-relaxed max-w-md">
              Walk-ins are always welcome, though weekend evenings and sunlit window booths fill quickly. Reserve your preferred slot online in moments.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('reserve')}
              className="mt-8 px-7 py-3.5 bg-[#FAF7F2] text-[#1D3C34] text-sm font-medium hover:bg-[#EFE7DA] transition-colors cursor-pointer whitespace-nowrap"
            >
              Book Your Table
            </button>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-10 lg:pl-8 lg:border-l border-[#2D544A]">
            <div>
              <div className="flex items-center gap-2 text-[#D5C3A5] text-xs font-medium mb-3">
                <Clock className="w-4 h-4" />
                <span>Opening Hours</span>
              </div>
              <dl className="space-y-2.5 text-sm text-[#EFE7DA] tabular-nums">
                <div className="flex justify-between gap-4 border-b border-[#2D544A] pb-2">
                  <dt>Monday – Thursday</dt>
                  <dd>8:00 AM – 10:30 PM</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#2D544A] pb-2">
                  <dt>Friday – Saturday</dt>
                  <dd>8:00 AM – 11:30 PM</dd>
                </div>
                <div className="flex justify-between gap-4 pb-1">
                  <dt>Sunday</dt>
                  <dd>8:30 AM – 10:30 PM</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-6">
              <div>
                <div className="flex items-center gap-2 text-[#D5C3A5] text-xs font-medium mb-2">
                  <MapPin className="w-4 h-4" />
                  <span>Location</span>
                </div>
                <p className="text-sm text-[#EFE7DA] leading-relaxed">
                  412, 12th Main Road, HAL 2nd Stage
                  <br />
                  Indiranagar, Bengaluru 560038
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-[#D5C3A5] text-xs font-medium mb-2">
                  <Phone className="w-4 h-4" />
                  <span>Contact</span>
                </div>
                <p className="text-sm text-[#EFE7DA] tabular-nums">+91 80 4128 7790</p>
                <p className="text-sm text-[#DCE4DF] inline-flex items-center gap-1.5 mt-1">
                  <Mail className="w-3.5 h-3.5 text-[#D5C3A5]" />
                  <span>hello@musafircafe.in</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
