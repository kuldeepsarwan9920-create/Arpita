export const CAFE_IMAGES = {
  hero: '/src/assets/images/hero_musafir_interior_1797868336999.jpg',
  about: '/src/assets/images/about_pour_craft_1797868337113.jpg',
  chaiCoffee: '/src/assets/images/dish_masala_chai_coffee_1797868337169.jpg',
  pizza: '/src/assets/images/dish_woodfired_pizza_1797868337587.jpg',
  pastaSnacks: '/src/assets/images/dish_cafe_snacks_pasta_1797868337412.jpg',
  dessert: '/src/assets/images/dish_saffron_dessert_1797868339724.jpg',
} as const;

export const ADMIN_EMAIL = 'kuldeepsarwan9920@gmail.com';
export const MAX_TABLES_PER_SLOT = 4;
export const GST_RATE = 0.05;

export const MENU_CATEGORIES = [
  'Coffee & Tea',
  'Cold Drinks',
  'Fast Food',
  'Pizza & Pasta',
  'Snacks',
  'Desserts',
] as const;

export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export const BOOKING_TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '01:30 PM',
  '04:00 PM',
  '05:30 PM',
  '07:00 PM',
  '08:30 PM',
  '10:00 PM',
] as const;

export type ReservationStatus = 'Pending' | 'Confirmed' | 'Cancelled';
export type OrderStatus = 'Received' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';
export type OrderType = 'Dine-In' | 'Pickup';
export type PaymentMethod = 'Razorpay' | 'Pay at Counter';
export type PaymentStatus = 'Pending' | 'Paid' | 'Pay at Counter';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  imageUrl: string;
  isPopular: boolean;
  isVeg: boolean;
  available: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  menuItemId: string;
  name: string;
  category: MenuCategory;
  price: number;
  imageUrl: string;
  qty: number;
}

export interface TableSlot {
  slotKey: string;
  date: string;
  time: string;
  bookedTables: number;
  maxTables: number;
  updatedAt?: unknown;
}

export interface Reservation {
  id: string;
  bookingCode: string;
  userId: string;
  slotKey: string;
  date: string;
  time: string;
  guests: number;
  fullName: string;
  phone: string;
  email: string;
  specialRequests: string;
  status: ReservationStatus;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface OrderItemSnapshot {
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
}

export interface CafeOrder {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  phone: string;
  email: string;
  orderType: OrderType;
  notes: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  status: OrderStatus;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface CustomerReview {
  id: string;
  userId: string;
  authorName: string;
  visitContext: string;
  rating: number;
  comment: string;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
}

export type AppView = 'home' | 'menu' | 'reserve' | 'checkout' | 'orders' | 'admin';

export const PHONE_PATTERN = /^[0-9+\-\s]{8,18}$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function buildSlotKey(date: string, time: string): string {
  const normalizedTime = time.replace(/\s+/g, '-').replace(/:/g, '-');
  return `${date}_${normalizedTime}`;
}

export function generateCode(prefix: 'MSF' | 'ORD'): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${year}-${suffix}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value || typeof value !== 'object') return 'Just now';
  const ts = value as { toDate?: () => Date; seconds?: number };
  let date: Date | null = null;
  if (typeof ts.toDate === 'function') {
    date = ts.toDate();
  } else if (typeof ts.seconds === 'number') {
    date = new Date(ts.seconds * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isTodayTimestamp(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const ts = value as { toDate?: () => Date; seconds?: number };
  const date =
    typeof ts.toDate === 'function'
      ? ts.toDate()
      : typeof ts.seconds === 'number'
        ? new Date(ts.seconds * 1000)
        : null;
  if (!date) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function getCategoryFallbackImage(category: MenuCategory): string {
  switch (category) {
    case 'Coffee & Tea':
      return CAFE_IMAGES.about;
    case 'Cold Drinks':
      return CAFE_IMAGES.chaiCoffee;
    case 'Pizza & Pasta':
      return CAFE_IMAGES.pizza;
    case 'Fast Food':
    case 'Snacks':
      return CAFE_IMAGES.pastaSnacks;
    case 'Desserts':
      return CAFE_IMAGES.dessert;
  }
}

export const INITIAL_MENU_ITEMS: Omit<MenuItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'kulhad-masala-chai',
    name: 'Kulhad Masala Chai',
    category: 'Coffee & Tea',
    description: 'Assam CTC simmered slow with crushed green cardamom, ginger root, and cinnamon, poured steaming into fluted clay kulhads.',
    price: 120,
    imageUrl: CAFE_IMAGES.chaiCoffee,
    isPopular: true,
    isVeg: true,
    available: true,
  },
  {
    id: 'chikmagalur-flat-white',
    name: 'Chikmagalur Flat White',
    category: 'Coffee & Tea',
    description: 'Double ristretto of single-estate medium roast beans finished with velvety microfoam.',
    price: 240,
    imageUrl: CAFE_IMAGES.about,
    isPopular: true,
    isVeg: true,
    available: true,
  },
  {
    id: 'kashmiri-kahwa-pot',
    name: 'Kashmiri Saffron Kahwa',
    category: 'Coffee & Tea',
    description: 'Fragrant green tea steeped with Pampore saffron strands, star anise, and toasted almond slivers.',
    price: 220,
    imageUrl: CAFE_IMAGES.chaiCoffee,
    isPopular: false,
    isVeg: true,
    available: true,
  },
  {
    id: 'hazelnut-cold-brew',
    name: 'Iced Hazelnut Cold Brew',
    category: 'Cold Drinks',
    description: 'Eighteen-hour steeped estate cold brew layered with roasted hazelnut cream over clear crystal ice.',
    price: 280,
    imageUrl: CAFE_IMAGES.chaiCoffee,
    isPopular: true,
    isVeg: true,
    available: true,
  },
  {
    id: 'rose-cardamom-cooler',
    name: 'Rose & Cardamom Tonic',
    category: 'Cold Drinks',
    description: 'Chilled sparkling botanical tonic lifted with Kannauj rose syrup, crushed elaichi, and fresh lime.',
    price: 210,
    imageUrl: CAFE_IMAGES.chaiCoffee,
    isPopular: false,
    isVeg: true,
    available: true,
  },
  {
    id: 'tandoori-paneer-pizza',
    name: 'Wood-Fired Tandoori Paneer Pizza',
    category: 'Pizza & Pasta',
    description: 'Forty-eight-hour sourdough crust charred in a stone oven with smoky paneer tikka, basil, red onions, and fresh mozzarella.',
    price: 495,
    imageUrl: CAFE_IMAGES.pizza,
    isPopular: true,
    isVeg: true,
    available: true,
  },
  {
    id: 'truffle-rose-penne',
    name: 'Roasted Tomato Rose Penne',
    category: 'Pizza & Pasta',
    description: 'Al dente bronze-die penne tossed in velvet tomato cream, aged parmesan shavings, garlic oil, and garden basil.',
    price: 440,
    imageUrl: CAFE_IMAGES.pastaSnacks,
    isPopular: true,
    isVeg: true,
    available: true,
  },
  {
    id: 'smoked-mushroom-sandwich',
    name: 'Smoked Mushroom Sourdough Melt',
    category: 'Fast Food',
    description: 'Grilled sourdough layered with thyme-roasted button mushrooms, caramelized shallots, and aged cheddar.',
    price: 340,
    imageUrl: CAFE_IMAGES.pastaSnacks,
    isPopular: false,
    isVeg: true,
    available: true,
  },
  {
    id: 'musafir-smash-burger',
    name: 'Crispy Herb Cottage Burger',
    category: 'Fast Food',
    description: 'Spiced paneer medallion in toasted brioche with pickled gherkins, mint aioli, and salted fries.',
    price: 360,
    imageUrl: CAFE_IMAGES.pastaSnacks,
    isPopular: false,
    isVeg: true,
    available: true,
  },
  {
    id: 'herb-garlic-fries',
    name: 'Rosemary Fries & Garlic Toast',
    category: 'Snacks',
    description: 'Golden hand-cut fries tossed with sea salt and rosemary beside blistered sourdough garlic bread.',
    price: 260,
    imageUrl: CAFE_IMAGES.pastaSnacks,
    isPopular: false,
    isVeg: true,
    available: true,
  },
  {
    id: 'saffron-pistachio-tiramisu',
    name: 'Saffron Pistachio Tiramisu',
    category: 'Desserts',
    description: 'Espresso-soaked savoiardi layered with mascarpone cream, Iranian pistachio crumble, and delicate rose petals.',
    price: 360,
    imageUrl: CAFE_IMAGES.dessert,
    isPopular: true,
    isVeg: true,
    available: true,
  },
  {
    id: 'dark-chocolate-brownie',
    name: 'Warm Walnut Brownie & Gelato',
    category: 'Desserts',
    description: 'Fudgy 70% dark chocolate walnut brownie served warm with vanilla bean gelato and crushed green pistachios.',
    price: 320,
    imageUrl: CAFE_IMAGES.dessert,
    isPopular: false,
    isVeg: true,
    available: true,
  },
];

export const FEATURED_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-ananya',
    userId: 'seed-guest-1',
    authorName: 'Ananya Deshmukh',
    visitContext: 'Sunday Morning · Indiranagar',
    rating: 5,
    comment: 'The sunlit arches and deep green booths make it feel like a slow retreat. Ordered the Chikmagalur flat white and wood-fired tandoori paneer pizza—both arrived spotless.',
  },
  {
    id: 'rev-rohan',
    userId: 'seed-guest-2',
    authorName: 'Rohan Malhotra',
    visitContext: 'Evening Reservation · 4 Guests',
    rating: 5,
    comment: 'Booking our table online took under a minute and our corner booth was waiting right on time. The saffron pistachio tiramisu is genuinely worth a return trip.',
  },
  {
    id: 'rev-meera',
    userId: 'seed-guest-3',
    authorName: 'Meera Iyer',
    visitContext: 'Pickup Order · Weekday Lunch',
    rating: 5,
    comment: 'I order the roasted tomato rose penne and iced hazelnut cold brew ahead of my commute. Packaging keeps everything crisp and warm right to my desk.',
  },
];
