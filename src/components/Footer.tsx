import React from 'react';
import { LogOut } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import type { AppView } from '../lib/types';

interface FooterProps {
  onNavigate: (view: AppView, anchorId?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { user, isAdmin, authBusy, signInWithGoogle, logout } = useAuth();

  return (
    <footer className="bg-[#142B25] text-[#EFE7DA] border-t border-[#25473E]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#25473E]">
          <div className="md:col-span-5">
            <h2 className="font-display text-3xl font-semibold text-[#FAF7F2] mb-2">
              Musafir Cafe
            </h2>
            <p className="font-display italic text-lg text-[#D5C3A5] mb-4">
              Har Safar Ka Ek Khoobsurat Thikana
            </p>
            <p className="text-sm text-[#CFC5B5] leading-relaxed max-w-sm">
              Single-estate Chikmagalur coffee, stone-fired sourdough plates, and quiet sunlit tables designed for slow conversations.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-medium text-[#D5C3A5] mb-4 tracking-wide">Explore</h3>
            <ul className="space-y-2.5 text-sm text-[#EFE7DA]">
              <li>
                <button type="button" onClick={() => onNavigate('menu')} className="hover:text-[#D5C3A5] transition-colors cursor-pointer">
                  Menu
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('reserve')} className="hover:text-[#D5C3A5] transition-colors cursor-pointer">
                  Book Table
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('orders')} className="hover:text-[#D5C3A5] transition-colors cursor-pointer">
                  My Orders
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#D5C3A5] transition-colors cursor-pointer">
                  Admin Panel
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-medium text-[#D5C3A5] mb-4 tracking-wide">Visit Us</h3>
            <p className="text-sm text-[#CFC5B5] leading-relaxed">
              412, 12th Main Road, HAL 2nd Stage
              <br />
              Indiranagar, Bengaluru 560038
            </p>
            <p className="text-sm text-[#CFC5B5] mt-3 tabular-nums">
              +91 80 4128 7790
              <br />
              hello@musafircafe.in
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-medium text-[#D5C3A5] mb-4 tracking-wide">Account</h3>
            {user ? (
              <div className="space-y-2">
                <p className="text-xs text-[#CFC5B5] truncate" title={user.email || ''}>
                  {user.displayName || user.email}
                </p>
                <p className="text-xs text-[#D5C3A5]">
                  {isAdmin ? 'Cafe Owner' : 'Guest Member'}
                </p>
                <button
                  type="button"
                  onClick={() => void logout()}
                  disabled={authBusy}
                  className="inline-flex items-center gap-1.5 text-xs text-[#FAF7F2] hover:text-[#D5C3A5] underline underline-offset-4 cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={authBusy}
                className="px-4 py-2 text-xs font-medium border border-[#D5C3A5]/60 text-[#FAF7F2] hover:bg-[#1D3C34] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {authBusy ? 'Signing in...' : 'Sign In with Google'}
              </button>
            )}
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#A9B5AE]">
          <span>© {new Date().getFullYear()} Musafir Cafe. All rights reserved.</span>
          <span>Open daily · 8:00 AM – 11:00 PM</span>
        </div>
      </div>
    </footer>
  );
}
