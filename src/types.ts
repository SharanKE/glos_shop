export type UnitType = 'kg' | 'g' | 'L' | 'ml' | 'packet' | 'piece';

export type LanguageCode = 'en' | 'hi';

export interface ShopSettings {
  shopName: string;
  upiId: string;
  phone: string;
  address: string;
  ownerEmail?: string;
  ownerPassword?: string;
  language?: LanguageCode;
  counterPin?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  unit: UnitType;
  stock: number;
  lowStockAt: number;
  barcode?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  unit: UnitType;
  stock: number;
  lowStockAt: number;
  category: string;
  barcode?: string;
  image?: string;
  variants?: ProductVariant[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  whatsappNumber?: string;
  password?: string;
  note: string;
  createdAt: string;
}

export interface BillItem {
  productId: string;
  variantId?: string;
  name: string;
  unit: string;
  price: number;
  qty: number;
}

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';
export type PaymentMethod = 'cash' | 'upi' | 'credit' | 'mixed';

export interface Bill {
  id: string;
  billNumber: number;
  items: BillItem[];
  total: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  customerId?: string;
  customerName?: string;
  createdAt: string;
  synced: boolean;
  voided?: boolean;
}

export interface CreditPayment {
  id: string;
  customerId: string;
  amount: number;
  method: 'cash' | 'upi';
  note?: string;
  createdAt: string;
  synced: boolean;
}

export type OrderPaymentPreference = 'cash_upi' | 'udhaar_request';

export interface OnlineOrder {
  id: string;
  customerId?: string;
  customerName: string;
  phone: string;
  email?: string;
  whatsappNumber?: string;
  addressNote: string;
  deliveryType: 'pickup' | 'delivery';
  paymentPreference?: OrderPaymentPreference;
  items: BillItem[];
  total: number;
  status: 'pending' | 'packed' | 'completed';
  createdAt: string;
}

export interface StoreState {
  settings: ShopSettings;
  products: Product[];
  customers: Customer[];
  bills: Bill[];
  creditPayments: CreditPayment[];
  onlineOrders: OnlineOrder[];
  nextBillNumber: number;
}
