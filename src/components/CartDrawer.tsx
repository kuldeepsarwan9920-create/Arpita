import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatINR, GST_RATE, type CartItem } from '../lib/types';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onRemoveItem: (menuItemId: string) => void;
  onCheckout: () => void;
  onBrowseMenu: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onBrowseMenu,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const tax = Math.round(subtotal * GST_RATE);
  const total = subtotal + tax;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Order Cart">
      <div
        className="fixed inset-0 bg-[#140E0A]/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-[#FAF7F2] h-full flex flex-col shadow-2xl border-l border-[#E4D9C8]">
        <div className="px-6 py-5 border-b border-[#E4D9C8] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#2B1E16]">Your Order Bag</h2>
            <p className="text-xs text-[#5E4738] tabular-nums">
              {items.reduce((acc, i) => acc + i.qty, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#5E4738] hover:text-[#2B1E16] cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-9 h-9 text-[#9C7A46] mb-4" strokeWidth={1.5} />
              <p className="font-display text-2xl text-[#2B1E16] mb-2">Your bag is empty</p>
              <p className="text-sm text-[#5E4738] mb-6 max-w-xs">
                Explore our handcrafted coffees, kulhad chai, sourdough pizzas, and seasonal desserts.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseMenu();
                }}
                className="px-6 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors cursor-pointer"
              >
                Explore Menu
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4D9C8]">
              {items.map((item) => (
                <li key={item.menuItemId} className="py-4 flex gap-4">
                  <div className="w-20 h-16 shrink-0 overflow-hidden bg-[#EFE7DA]">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      fallbackLabel={item.name}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#2B1E16] truncate">{item.name}</h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.menuItemId)}
                        className="text-[#8B715E] hover:text-[#9A2E2E] cursor-pointer p-0.5"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#5E4738] mt-0.5 tabular-nums">
                      {formatINR(item.price)} each
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D4C6B0] bg-[#FAF7F2]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.menuItemId, -1)}
                          className="w-8 h-8 flex items-center justify-center text-[#2B1E16] hover:bg-[#EFE7DA] cursor-pointer"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.menuItemId, 1)}
                          className="w-8 h-8 flex items-center justify-center text-[#2B1E16] hover:bg-[#EFE7DA] cursor-pointer"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#2B1E16] tabular-nums">
                        {formatINR(item.price * item.qty)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E4D9C8] bg-[#F2EBE0] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5E4738]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#5E4738]">
                <span>GST (5%)</span>
                <span className="tabular-nums">{formatINR(tax)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#2B1E16] pt-2 border-t border-[#DDD1BE]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full py-3 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium hover:bg-[#142B25] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
