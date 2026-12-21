import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import {
  formatINR,
  MENU_CATEGORIES,
  type CartItem,
  type MenuCategory,
  type MenuItem,
} from '../lib/types';
import { SafeImage } from './SafeImage';

interface MenuViewProps {
  menuItems: MenuItem[];
  loading: boolean;
  cart: CartItem[];
  onAddToCart: (item: MenuItem) => void;
  onUpdateQty: (menuItemId: string, delta: number) => void;
}

export function MenuView({
  menuItems,
  loading,
  cart,
  onAddToCart,
  onUpdateQty,
}: MenuViewProps) {
  const [activeCategory, setActiveCategory] = useState<'All' | MenuCategory>('All');
  const [searchTerm, setSearchTerm] = useState('');

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.menuItemId, item.qty);
    }
    return map;
  }, [cart]);

  const filteredItems = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (needle) {
        return (
          item.name.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle) ||
          item.category.toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [menuItems, activeCategory, searchTerm]);

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-20 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#E4D9C8]">
        <div>
          <p className="text-xs font-medium text-[#9C7A46] tracking-wide mb-2">Digital Menu</p>
          <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold text-[#2B1E16] leading-tight">
            Crafted Fresh All Day
          </h1>
          <p className="text-sm text-[#5E4738] mt-2 max-w-xl">
            Every beverage and sourdough plate is prepared to order for dine-in service or express pickup. All prices in Indian Rupees (₹).
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#8B715E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search chai, pizza, tiramisu..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F2] border border-[#D4C6B0] text-sm text-[#2B1E16] placeholder:text-[#968272] focus:outline-none focus:border-[#1D3C34]"
            aria-label="Search menu items"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="py-6 overflow-x-auto">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EFE7DA] border border-[#E4D9C8] min-w-max">
          {(['All', ...MENU_CATEGORIES] as const).map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D3C34] text-[#FAF7F2]'
                    : 'text-[#5E4738] hover:text-[#2B1E16]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12 py-6">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="animate-pulse">
              <div className="aspect-[4/3] bg-[#EAE0D0] mb-4" />
              <div className="h-4 w-24 bg-[#EAE0D0] mb-2" />
              <div className="h-6 w-48 bg-[#EAE0D0] mb-2" />
              <div className="h-10 w-full bg-[#EAE0D0]" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-20 text-center bg-[#F2EBE0] border border-[#E4D9C8]">
          <p className="font-display text-2xl text-[#2B1E16] mb-2">No dishes matched your filter</p>
          <p className="text-sm text-[#5E4738] mb-5">
            Try switching categories or clearing your search term.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('All');
              setSearchTerm('');
            }}
            className="px-5 py-2 bg-[#1D3C34] text-[#FAF7F2] text-sm font-medium cursor-pointer"
          >
            Show All Items
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12 pt-4">
          {filteredItems.map((item) => {
            const qty = cartQtyMap.get(item.id) || 0;
            return (
              <article key={item.id} className="flex flex-col group">
                <div className="aspect-[4/3] overflow-hidden bg-[#EAE0D0] mb-4 relative">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                      !item.available ? 'opacity-60 grayscale' : ''
                    }`}
                    fallbackLabel={item.name}
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-[#6E5544] mb-1.5">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                  {item.isPopular && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#9C7A46] font-medium">House Favorite</span>
                    </>
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-2xl font-semibold text-[#2B1E16] leading-snug">
                    {item.name}
                  </h2>
                  <span className="text-[15px] font-semibold text-[#1D3C34] tabular-nums shrink-0">
                    {formatINR(item.price)}
                  </span>
                </div>
                <p className="text-sm text-[#5E4738] leading-relaxed mt-2 flex-1">
                  {item.description}
                </p>

                <div className="mt-5 pt-1">
                  {!item.available ? (
                    <span className="text-xs font-medium text-[#8B715E]">Currently unavailable</span>
                  ) : qty > 0 ? (
                    <div className="inline-flex items-center border border-[#1D3C34] bg-[#FAF7F2]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="w-9 h-9 flex items-center justify-center text-[#1D3C34] hover:bg-[#EFE7DA] cursor-pointer"
                        aria-label={`Remove one ${item.name}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-semibold text-[#1D3C34] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="w-9 h-9 flex items-center justify-center text-[#1D3C34] hover:bg-[#EFE7DA] cursor-pointer"
                        aria-label={`Add one more ${item.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddToCart(item)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1D3C34] text-[#FAF7F2] text-xs font-medium hover:bg-[#142B25] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Cart</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
