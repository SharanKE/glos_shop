import type { StoreState } from './types';

const DB_NAME = 'gramin-store-pos-db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'main';
const LOCAL_FALLBACK_KEY = 'gramin_store_pos_fallback_v1';

export const DEFAULT_STORE_STATE: StoreState = {
  settings: {
    shopName: 'Eshwar Store',
    upiId: 'shopkeeper@upi',
    phone: '9876543210',
    address: 'Near Maramma Gudi Temple, Kurudihalli',
    ownerEmail: 'store@graminshop.in',
    ownerPassword: '1234',
  },
  products: [
    {
      id: 'p1',
      name: 'Chakki Atta (Wheat Flour)',
      price: 42,
      unit: 'kg',
      stock: 135,
      lowStockAt: 20,
      category: 'Grains & Flour',
      variants: [
        { id: 'v-atta-1', name: 'Chakki Atta 1 kg', price: 42, unit: 'kg', stock: 85, lowStockAt: 20, barcode: '890101' },
        { id: 'v-atta-5', name: 'Chakki Atta 5 kg Bag', price: 200, unit: 'packet', stock: 30, lowStockAt: 8, barcode: '890151' },
        { id: 'v-atta-10', name: 'Chakki Atta 10 kg Bag', price: 390, unit: 'packet', stock: 20, lowStockAt: 5, barcode: '890161' },
      ],
    },
    {
      id: 'p2',
      name: 'Dal (Pulses)',
      price: 145,
      unit: 'kg',
      stock: 84,
      lowStockAt: 10,
      category: 'Pulses',
      variants: [
        { id: 'v-toor', name: 'Toor Dal (Arhar) 1 kg', price: 145, unit: 'kg', stock: 34, lowStockAt: 10, barcode: '890102' },
        { id: 'v-toor-500', name: 'Toor Dal 500g', price: 75, unit: 'packet', stock: 20, lowStockAt: 6, barcode: '890132' },
        { id: 'v-moong', name: 'Moong Dal (Yellow) 1 kg', price: 120, unit: 'kg', stock: 18, lowStockAt: 8, barcode: '890112' },
        { id: 'v-chana', name: 'Chana Dal 1 kg', price: 90, unit: 'kg', stock: 12, lowStockAt: 8, barcode: '890122' },
        { id: 'v-urad', name: 'Urad Dal 1 kg', price: 130, unit: 'kg', stock: 14, lowStockAt: 6, barcode: '890142' },
      ],
    },
    {
      id: 'p3',
      name: 'Rice',
      price: 55,
      unit: 'kg',
      stock: 120,
      lowStockAt: 15,
      category: 'Grains & Flour',
      variants: [
        { id: 'v-rice-daily', name: 'Sona Masoori 1 kg', price: 55, unit: 'kg', stock: 60, lowStockAt: 15, barcode: '890103' },
        { id: 'v-rice-5kg', name: 'Sona Masoori 5 kg Bag', price: 265, unit: 'packet', stock: 20, lowStockAt: 5, barcode: '890123' },
        { id: 'v-rice-basmati', name: 'Basmati Rice 1 kg', price: 95, unit: 'kg', stock: 25, lowStockAt: 10, barcode: '890113' },
        { id: 'v-rice-kolam', name: 'Kolam Rice 1 kg', price: 62, unit: 'kg', stock: 15, lowStockAt: 5, barcode: '890133' },
      ],
    },
    {
      id: 'p4',
      name: 'Cooking Oil',
      price: 155,
      unit: 'L',
      stock: 60,
      lowStockAt: 8,
      category: 'Oil & Ghee',
      variants: [
        { id: 'v-mustard-1l', name: 'Mustard Oil 1 Litre', price: 155, unit: 'L', stock: 22, lowStockAt: 8, barcode: '890104' },
        { id: 'v-mustard-500', name: 'Mustard Oil 500 ml', price: 82, unit: 'packet', stock: 14, lowStockAt: 5, barcode: '890114' },
        { id: 'v-sunflower-1l', name: 'Sunflower Oil 1 Litre', price: 135, unit: 'L', stock: 12, lowStockAt: 6, barcode: '890124' },
        { id: 'v-groundnut-1l', name: 'Groundnut Oil 1 Litre', price: 175, unit: 'L', stock: 12, lowStockAt: 5, barcode: '890134' },
      ],
    },
    {
      id: 'p5',
      name: 'Sugar & Jaggery',
      price: 46,
      unit: 'kg',
      stock: 70,
      lowStockAt: 10,
      category: 'Essentials',
      variants: [
        { id: 'v-sugar-1', name: 'Sugar (Cheeni) 1 kg', price: 46, unit: 'kg', stock: 40, lowStockAt: 10, barcode: '890105' },
        { id: 'v-sugar-5', name: 'Sugar 5 kg Pack', price: 225, unit: 'packet', stock: 15, lowStockAt: 5, barcode: '890115' },
        { id: 'v-jaggery', name: 'Desi Jaggery (Gud) 1 kg', price: 65, unit: 'kg', stock: 15, lowStockAt: 5, barcode: '890125' },
      ],
    },
    {
      id: 'p6',
      name: 'Salt (Namak)',
      price: 28,
      unit: 'packet',
      stock: 60,
      lowStockAt: 10,
      category: 'Essentials',
      variants: [
        { id: 'v-salt-tata', name: 'Tata Iodized Salt 1 kg', price: 28, unit: 'packet', stock: 45, lowStockAt: 10, barcode: '890106' },
        { id: 'v-salt-rock', name: 'Sendha Namak 500g', price: 35, unit: 'packet', stock: 15, lowStockAt: 5, barcode: '890116' },
      ],
    },
    {
      id: 'p7',
      name: 'Tea & Coffee',
      price: 110,
      unit: 'packet',
      stock: 56,
      lowStockAt: 8,
      category: 'Beverages',
      variants: [
        { id: 'v-tea-tata', name: 'Tata Tea Gold 250g', price: 140, unit: 'packet', stock: 14, lowStockAt: 5, barcode: '890107' },
        { id: 'v-tea-red', name: 'Red Label Tea 250g', price: 125, unit: 'packet', stock: 12, lowStockAt: 5, barcode: '890117' },
        { id: 'v-tea-small', name: 'Chai Small Pack ₹10', price: 10, unit: 'packet', stock: 20, lowStockAt: 8, barcode: '890127' },
        { id: 'v-coffee-50', name: 'Instant Coffee 50g', price: 115, unit: 'packet', stock: 10, lowStockAt: 4, barcode: '890137' },
      ],
    },
    {
      id: 'p8',
      name: 'Biscuits',
      price: 20,
      unit: 'packet',
      stock: 130,
      lowStockAt: 15,
      category: 'Snacks',
      variants: [
        { id: 'v-parleg-10', name: 'Parle-G ₹10', price: 10, unit: 'packet', stock: 36, lowStockAt: 10, barcode: '890108' },
        { id: 'v-parleg-25', name: 'Parle-G Family ₹25', price: 25, unit: 'packet', stock: 22, lowStockAt: 8, barcode: '890118' },
        { id: 'v-goodday', name: 'Good Day ₹20', price: 20, unit: 'packet', stock: 24, lowStockAt: 8, barcode: '890128' },
        { id: 'v-marielight', name: 'Marie Light ₹30', price: 30, unit: 'packet', stock: 16, lowStockAt: 6, barcode: '890138' },
        { id: 'v-sunfeast-df', name: 'Dark Fantasy ₹35', price: 35, unit: 'packet', stock: 12, lowStockAt: 5, barcode: '890148' },
        { id: 'v-oreo', name: 'Oreo Cream ₹35', price: 35, unit: 'packet', stock: 20, lowStockAt: 6, barcode: '890158' },
      ],
    },
    {
      id: 'p9',
      name: 'Bath Soap',
      price: 35,
      unit: 'piece',
      stock: 40,
      lowStockAt: 8,
      category: 'Personal Care',
      variants: [
        { id: 'v-lux', name: 'Lux Soap', price: 35, unit: 'piece', stock: 12, lowStockAt: 6, barcode: '890109' },
        { id: 'v-lifebuoy', name: 'Lifebuoy Soap', price: 32, unit: 'piece', stock: 12, lowStockAt: 6, barcode: '890119' },
        { id: 'v-dettol', name: 'Dettol Soap', price: 45, unit: 'piece', stock: 10, lowStockAt: 5, barcode: '890129' },
        { id: 'v-santoor', name: 'Santoor Soap', price: 38, unit: 'piece', stock: 6, lowStockAt: 5, barcode: '890139' },
      ],
    },
    {
      id: 'p10',
      name: 'Fresh Milk & Curd',
      price: 30,
      unit: 'packet',
      stock: 32,
      lowStockAt: 5,
      category: 'Dairy',
      variants: [
        { id: 'v-milk-500', name: 'Milk 500 ml Pouch', price: 30, unit: 'packet', stock: 14, lowStockAt: 5, barcode: '890110' },
        { id: 'v-milk-1l', name: 'Milk 1 Litre Pouch', price: 58, unit: 'packet', stock: 8, lowStockAt: 4, barcode: '890120' },
        { id: 'v-curd-400', name: 'Fresh Curd (Dahi) 400g', price: 35, unit: 'packet', stock: 10, lowStockAt: 4, barcode: '890130' },
      ],
    },
    {
      id: 'p11',
      name: 'Poha, Rava & Besan',
      price: 32,
      unit: 'packet',
      stock: 48,
      lowStockAt: 8,
      category: 'Grains & Flour',
      variants: [
        { id: 'v-poha-500', name: 'Thick Poha 500g', price: 32, unit: 'packet', stock: 18, lowStockAt: 6 },
        { id: 'v-rava-500', name: 'Bombay Rava (Suji) 500g', price: 30, unit: 'packet', stock: 16, lowStockAt: 6 },
        { id: 'v-besan-500', name: 'Besan (Gram Flour) 500g', price: 52, unit: 'packet', stock: 14, lowStockAt: 5 },
      ],
    },
    {
      id: 'p12',
      name: 'Daily Masala Powders',
      price: 32,
      unit: 'packet',
      stock: 60,
      lowStockAt: 10,
      category: 'Masalas & Spices',
      variants: [
        { id: 'v-haldi', name: 'Turmeric (Haldi) 100g', price: 32, unit: 'packet', stock: 18, lowStockAt: 6 },
        { id: 'v-mirchi', name: 'Red Chilli (Mirchi) 100g', price: 42, unit: 'packet', stock: 16, lowStockAt: 6 },
        { id: 'v-dhaniya', name: 'Coriander (Dhaniya) 100g', price: 30, unit: 'packet', stock: 16, lowStockAt: 6 },
        { id: 'v-garam', name: 'Garam Masala 100g', price: 68, unit: 'packet', stock: 10, lowStockAt: 4 },
      ],
    },
    {
      id: 'p13',
      name: 'Whole Spices (Jeera & Rai)',
      price: 55,
      unit: 'packet',
      stock: 36,
      lowStockAt: 6,
      category: 'Masalas & Spices',
      variants: [
        { id: 'v-jeera', name: 'Jeera (Cumin) 100g', price: 55, unit: 'packet', stock: 14, lowStockAt: 5 },
        { id: 'v-rai', name: 'Mustard Seeds (Rai) 100g', price: 22, unit: 'packet', stock: 12, lowStockAt: 5 },
        { id: 'v-pepper', name: 'Black Pepper 50g', price: 48, unit: 'packet', stock: 10, lowStockAt: 4 },
      ],
    },
    {
      id: 'p14',
      name: 'Pure Desi Ghee',
      price: 145,
      unit: 'packet',
      stock: 18,
      lowStockAt: 4,
      category: 'Oil & Ghee',
      variants: [
        { id: 'v-ghee-200', name: 'Desi Ghee 200 ml', price: 145, unit: 'packet', stock: 12, lowStockAt: 4 },
        { id: 'v-ghee-500', name: 'Desi Ghee 500 ml', price: 340, unit: 'packet', stock: 6, lowStockAt: 2 },
      ],
    },
    {
      id: 'p15',
      name: 'Chips & Namkeen',
      price: 20,
      unit: 'packet',
      stock: 72,
      lowStockAt: 12,
      category: 'Snacks',
      variants: [
        { id: 'v-chips-salted', name: 'Salted Chips ₹20', price: 20, unit: 'packet', stock: 24, lowStockAt: 8 },
        { id: 'v-chips-masala', name: 'Masala Chips ₹20', price: 20, unit: 'packet', stock: 24, lowStockAt: 8 },
        { id: 'v-bhujia', name: 'Aloo Bhujia 200g', price: 55, unit: 'packet', stock: 12, lowStockAt: 5 },
        { id: 'v-mixture', name: 'Spicy Mixture 200g', price: 45, unit: 'packet', stock: 12, lowStockAt: 5 },
      ],
    },
    {
      id: 'p16',
      name: 'Cold Drinks & Juices',
      price: 20,
      unit: 'piece',
      stock: 48,
      lowStockAt: 10,
      category: 'Beverages',
      variants: [
        { id: 'v-cola-750', name: 'Cola 750 ml Bottle', price: 45, unit: 'piece', stock: 14, lowStockAt: 5 },
        { id: 'v-lemon-750', name: 'Lemon Soda 750 ml', price: 45, unit: 'piece', stock: 12, lowStockAt: 5 },
        { id: 'v-mango-200', name: 'Mango Juice 200 ml', price: 20, unit: 'packet', stock: 14, lowStockAt: 6 },
        { id: 'v-mango-1l', name: 'Mango Juice 1 Litre', price: 110, unit: 'packet', stock: 8, lowStockAt: 3 },
      ],
    },
    {
      id: 'p17',
      name: 'Bread & Eggs',
      price: 40,
      unit: 'packet',
      stock: 30,
      lowStockAt: 6,
      category: 'Dairy',
      variants: [
        { id: 'v-bread-white', name: 'White Bread Loaf', price: 40, unit: 'packet', stock: 10, lowStockAt: 4 },
        { id: 'v-bread-brown', name: 'Brown Bread Loaf', price: 48, unit: 'packet', stock: 6, lowStockAt: 3 },
        { id: 'v-eggs-6', name: 'Farm Eggs (6 pcs)', price: 45, unit: 'packet', stock: 8, lowStockAt: 4 },
        { id: 'v-eggs-12', name: 'Farm Eggs (12 pcs)', price: 88, unit: 'packet', stock: 6, lowStockAt: 3 },
      ],
    },
    {
      id: 'p18',
      name: 'Toothpaste & Shampoo',
      price: 62,
      unit: 'piece',
      stock: 42,
      lowStockAt: 8,
      category: 'Personal Care',
      variants: [
        { id: 'v-paste-100', name: 'Herbal / Mint Toothpaste 100g', price: 62, unit: 'piece', stock: 14, lowStockAt: 5 },
        { id: 'v-shampoo-175', name: 'Shampoo Bottle 175 ml', price: 110, unit: 'piece', stock: 10, lowStockAt: 4 },
        { id: 'v-shampoo-strip', name: 'Shampoo Sachet Strip (10 pcs)', price: 10, unit: 'packet', stock: 18, lowStockAt: 6 },
      ],
    },
    {
      id: 'p19',
      name: 'Washing & Cleaning',
      price: 25,
      unit: 'packet',
      stock: 52,
      lowStockAt: 8,
      category: 'Household',
      variants: [
        { id: 'v-surf-1kg', name: 'Detergent Powder 1 kg', price: 95, unit: 'packet', stock: 16, lowStockAt: 5 },
        { id: 'v-det-bar', name: 'Detergent Washing Bar', price: 20, unit: 'piece', stock: 18, lowStockAt: 6 },
        { id: 'v-dish-bar', name: 'Dishwash Bar', price: 25, unit: 'piece', stock: 12, lowStockAt: 5 },
        { id: 'v-floor-500', name: 'Floor Cleaner 500 ml', price: 85, unit: 'piece', stock: 6, lowStockAt: 3 },
      ],
    },
    {
      id: 'p20',
      name: 'Dry Beans & Chana',
      price: 50,
      unit: 'packet',
      stock: 32,
      lowStockAt: 6,
      category: 'Pulses',
      variants: [
        { id: 'v-desi-chana', name: 'Desi Chana 500g', price: 50, unit: 'packet', stock: 12, lowStockAt: 4 },
        { id: 'v-kabuli-chana', name: 'Kabuli Chana 500g', price: 75, unit: 'packet', stock: 10, lowStockAt: 4 },
        { id: 'v-rajma', name: 'Rajma (Red Kidney Beans) 500g', price: 78, unit: 'packet', stock: 10, lowStockAt: 4 },
      ],
    },
  ],
  customers: [
    { id: 'c1', name: 'Ramesh Yadav', phone: '9876501122', note: 'Near Hanuman Mandir', createdAt: new Date(Date.now() - 86400000 * 12).toISOString() },
    { id: 'c2', name: 'Sunita Devi', phone: '9876503344', note: 'East Tola, Teacher house', createdAt: new Date(Date.now() - 86400000 * 7).toISOString() },
    { id: 'c3', name: 'Mahesh Kumar', phone: '9876505566', note: 'Tractor mechanic', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() },
  ],
  bills: [
    {
      id: 'b1',
      billNumber: 101,
      items: [
        { productId: 'p1', name: 'Chakki Atta (Wheat Flour)', unit: 'kg', price: 42, qty: 5 },
        { productId: 'p4', name: 'Mustard Oil (Kachi Ghani)', unit: 'L', price: 155, qty: 1 },
      ],
      total: 365,
      paidAmount: 100,
      dueAmount: 265,
      paymentStatus: 'partial',
      paymentMethod: 'mixed',
      customerId: 'c1',
      customerName: 'Ramesh Yadav',
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      synced: true,
    },
    {
      id: 'b2',
      billNumber: 102,
      items: [
        { productId: 'p2', name: 'Toor Dal (Arhar)', unit: 'kg', price: 145, qty: 2 },
        { productId: 'p5', name: 'Sugar (Cheeni)', unit: 'kg', price: 46, qty: 2 },
      ],
      total: 382,
      paidAmount: 0,
      dueAmount: 382,
      paymentStatus: 'unpaid',
      paymentMethod: 'credit',
      customerId: 'c2',
      customerName: 'Sunita Devi',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      synced: false,
    },
  ],
  creditPayments: [],
  onlineOrders: [
    {
      id: 'o1',
      customerName: 'Anil Verma',
      phone: '9876507788',
      addressNote: 'Near Panchayat Bhavan',
      deliveryType: 'pickup',
      items: [
        { productId: 'p3', name: 'Basmati / Everyday Rice', unit: 'kg', price: 65, qty: 2 },
        { productId: 'p6', name: 'Tata Salt (Iodized)', unit: 'packet', price: 28, qty: 1 },
      ],
      total: 158,
      status: 'pending',
      createdAt: new Date(Date.now() - 1800000).toISOString(),
    },
  ],
  nextBillNumber: 103,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function migrateDefaultBranding(state: StoreState): StoreState {
  const existingIds = new Set(state.products.map((p) => p.id));
  const missingDefaults = DEFAULT_STORE_STATE.products.filter((p) => !existingIds.has(p.id));
  const needsBrandUpdate =
    state.settings.shopName === 'Shree Ganesh Kirana Store' ||
    state.settings.address === 'Main Bazaar Road, Rampur Village';

  if (!needsBrandUpdate && missingDefaults.length === 0) {
    return state;
  }

  return {
    ...state,
    products: missingDefaults.length > 0 ? [...state.products, ...missingDefaults] : state.products,
    settings: {
      ...state.settings,
      shopName:
        state.settings.shopName === 'Shree Ganesh Kirana Store'
          ? 'Eshwar Store'
          : state.settings.shopName,
      address:
        state.settings.address === 'Main Bazaar Road, Rampur Village'
          ? 'Near Maramma Gudi Temple, Kurudihalli'
          : state.settings.address,
    },
  };
}

export async function loadStoreState(): Promise<StoreState> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => {
        if (req.result) {
          resolve(migrateDefaultBranding(req.result as StoreState));
        } else {
          resolve(DEFAULT_STORE_STATE);
        }
      };
      req.onerror = () => {
        const fallback = localStorage.getItem(LOCAL_FALLBACK_KEY);
        resolve(
          fallback
            ? migrateDefaultBranding(JSON.parse(fallback) as StoreState)
            : DEFAULT_STORE_STATE
        );
      };
    });
  } catch {
    const fallback = localStorage.getItem(LOCAL_FALLBACK_KEY);
    return fallback
      ? migrateDefaultBranding(JSON.parse(fallback) as StoreState)
      : DEFAULT_STORE_STATE;
  }
}

export async function saveStoreState(state: StoreState): Promise<void> {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore localStorage quota errors if IndexedDB succeeds
  }
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback already saved in localStorage
  }
}
