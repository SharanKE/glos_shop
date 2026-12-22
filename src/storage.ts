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
    { id: 'p1', name: 'Chakki Atta (Wheat Flour)', price: 42, unit: 'kg', stock: 85, lowStockAt: 20, category: 'Grains & Flour', barcode: '890101' },
    {
      id: 'p2',
      name: 'Dal (Pulses)',
      price: 145,
      unit: 'kg',
      stock: 64,
      lowStockAt: 10,
      category: 'Pulses',
      variants: [
        { id: 'v-toor', name: 'Toor Dal (Arhar)', price: 145, unit: 'kg', stock: 34, lowStockAt: 10, barcode: '890102' },
        { id: 'v-moong', name: 'Moong Dal (Yellow)', price: 120, unit: 'kg', stock: 18, lowStockAt: 8, barcode: '890112' },
        { id: 'v-chana', name: 'Chana Dal', price: 90, unit: 'kg', stock: 12, lowStockAt: 8, barcode: '890122' },
      ],
    },
    {
      id: 'p3',
      name: 'Rice',
      price: 65,
      unit: 'kg',
      stock: 85,
      lowStockAt: 15,
      category: 'Grains & Flour',
      variants: [
        { id: 'v-rice-daily', name: 'Everyday Rice (Sona Masoori)', price: 55, unit: 'kg', stock: 60, lowStockAt: 15, barcode: '890103' },
        { id: 'v-rice-basmati', name: 'Basmati Rice', price: 95, unit: 'kg', stock: 25, lowStockAt: 10, barcode: '890113' },
      ],
    },
    {
      id: 'p4',
      name: 'Cooking Oil',
      price: 155,
      unit: 'L',
      stock: 48,
      lowStockAt: 8,
      category: 'Oil & Ghee',
      variants: [
        { id: 'v-mustard-1l', name: 'Mustard Oil (1 Litre)', price: 155, unit: 'L', stock: 22, lowStockAt: 8, barcode: '890104' },
        { id: 'v-mustard-500', name: 'Mustard Oil (500 ml)', price: 82, unit: 'packet', stock: 14, lowStockAt: 5, barcode: '890114' },
        { id: 'v-sunflower-1l', name: 'Sunflower Refined Oil (1L)', price: 135, unit: 'L', stock: 12, lowStockAt: 6, barcode: '890124' },
      ],
    },
    { id: 'p5', name: 'Sugar (Cheeni)', price: 46, unit: 'kg', stock: 40, lowStockAt: 10, category: 'Essentials', barcode: '890105' },
    { id: 'p6', name: 'Tata Salt (Iodized)', price: 28, unit: 'packet', stock: 45, lowStockAt: 10, category: 'Essentials', barcode: '890106' },
    {
      id: 'p7',
      name: 'Tea Powder (Chai)',
      price: 110,
      unit: 'packet',
      stock: 46,
      lowStockAt: 8,
      category: 'Beverages',
      variants: [
        { id: 'v-tea-tata', name: 'Tata Tea Gold (250g)', price: 140, unit: 'packet', stock: 14, lowStockAt: 5, barcode: '890107' },
        { id: 'v-tea-red', name: 'Red Label (250g)', price: 125, unit: 'packet', stock: 12, lowStockAt: 5, barcode: '890117' },
        { id: 'v-tea-small', name: 'Chai Small Pack (₹10)', price: 10, unit: 'packet', stock: 20, lowStockAt: 8, barcode: '890127' },
      ],
    },
    {
      id: 'p8',
      name: 'Biscuits',
      price: 20,
      unit: 'packet',
      stock: 110,
      lowStockAt: 15,
      category: 'Snacks',
      variants: [
        { id: 'v-parleg-10', name: 'Parle-G (Small ₹10)', price: 10, unit: 'packet', stock: 36, lowStockAt: 10, barcode: '890108' },
        { id: 'v-parleg-25', name: 'Parle-G (Family ₹25)', price: 25, unit: 'packet', stock: 22, lowStockAt: 8, barcode: '890118' },
        { id: 'v-goodday', name: 'Britannia Good Day (₹20)', price: 20, unit: 'packet', stock: 24, lowStockAt: 8, barcode: '890128' },
        { id: 'v-marielight', name: 'Sunfeast Marie Light (₹30)', price: 30, unit: 'packet', stock: 16, lowStockAt: 6, barcode: '890138' },
        { id: 'v-sunfeast-df', name: 'Sunfeast Dark Fantasy (₹35)', price: 35, unit: 'packet', stock: 12, lowStockAt: 5, barcode: '890148' },
      ],
    },
    {
      id: 'p9',
      name: 'Bath Soap',
      price: 35,
      unit: 'piece',
      stock: 28,
      lowStockAt: 8,
      category: 'Personal Care',
      variants: [
        { id: 'v-lux', name: 'Lux Soap', price: 35, unit: 'piece', stock: 6, lowStockAt: 8, barcode: '890109' },
        { id: 'v-lifebuoy', name: 'Lifebuoy Soap', price: 32, unit: 'piece', stock: 12, lowStockAt: 6, barcode: '890119' },
        { id: 'v-dettol', name: 'Dettol Soap', price: 45, unit: 'piece', stock: 10, lowStockAt: 5, barcode: '890129' },
      ],
    },
    {
      id: 'p10',
      name: 'Fresh Milk',
      price: 30,
      unit: 'packet',
      stock: 22,
      lowStockAt: 5,
      category: 'Dairy',
      variants: [
        { id: 'v-milk-500', name: 'Milk 500 ml Pouch', price: 30, unit: 'packet', stock: 14, lowStockAt: 5, barcode: '890110' },
        { id: 'v-milk-1l', name: 'Milk 1 Litre Pouch', price: 58, unit: 'packet', stock: 8, lowStockAt: 4, barcode: '890120' },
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
  if (
    state.settings.shopName === 'Shree Ganesh Kirana Store' ||
    state.settings.address === 'Main Bazaar Road, Rampur Village'
  ) {
    return {
      ...state,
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
  return state;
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
