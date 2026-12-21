import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { AppView } from '../lib/types';

interface NavbarProps {
  currentView: AppView;
  cartCount: number;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onOpenCart: () => void;
}

export function Navbar({ currentView, cartCount, onNavigate, onOpenCart }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView, anchorId?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchorId);
  };

  const linkClass = (active: boolean) =>
    `text-sm whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer pb-0.5 border-b ${
      active
        ? 'text-[#1D3C34] border-[#1D3C34] font-medium'
        : 'text-[#5E4738] border-transparent hover:text-[#1D3C34] hover:border-[#9C7A46]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E4D9C8]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 md:h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-2xl md:text-[28px] font-semibold tracking-tight text-[#2B1E16] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3C34]"
        >
          Musafir Cafe
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          <button type="button" onClick={() => handleNav('menu')} className={linkClass(currentView === 'menu')}>
            Menu
          </button>
          <button type="button" onClick={() => handleNav('reserve')} className={linkClass(currentView === 'reserve')}>
            Book Table
          </button>
          <button type="button" onClick={() => handleNav('home', 'about')} className={linkClass(false)}>
            Our Story
          </button>
          <button type="button" onClick={() => handleNav('orders')} className={linkClass(currentView === 'orders')}>
            My Orders
          </button>
          <button type="button" onClick={() => handleNav('admin')} className={linkClass(currentView === 'admin')}>
            Admin
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium whitespace-nowrap shrink-0 hover:bg-[#142B25] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9C7A46]"
            aria-label={`Open cart with ${cartCount} items`}
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
            <span className="tabular-nums">{cartCount > 0 ? `Cart (${cartCount})` : 'Cart'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#2B1E16] hover:text-[#1D3C34] cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          className="md:hidden border-t border-[#E4D9C8] bg-[#FAF7F2] px-5 py-4 flex flex-col gap-3"
          aria-label="Mobile navigation"
        >
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="text-left py-2 text-base text-[#2B1E16] border-b border-[#EFE7DA] cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('menu')}
            className="text-left py-2 text-base text-[#2B1E16] border-b border-[#EFE7DA] cursor-pointer"
          >
            Menu
          </button>
          <button
            type="button"
            onClick={() => handleNav('reserve')}
            className="text-left py-2 text-base text-[#2B1E16] border-b border-[#EFE7DA] cursor-pointer"
          >
            Book Table
          </button>
          <button
            type="button"
            onClick={() => handleNav('home', 'about')}
            className="text-left py-2 text-base text-[#2B1E16] border-b border-[#EFE7DA] cursor-pointer"
          >
            Our Story
          </button>
          <button
            type="button"
            onClick={() => handleNav('orders')}
            className="text-left py-2 text-base text-[#2B1E16] border-b border-[#EFE7DA] cursor-pointer"
          >
            My Orders
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="text-left py-2 text-base text-[#2B1E16] cursor-pointer"
          >
            Admin Dashboard
          </button>
        </nav>
      )}
    </header>
  );
}
