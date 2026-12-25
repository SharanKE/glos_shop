import type { Customer, OnlineOrder, ShopSettings, StoreState } from './types';

export const SUPABASE_SQL_SETUP = `-- Run this in your Supabase SQL Editor (https://supabase.com)
create table if not exists store_snapshot (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists customers (
  id text primary key,
  name text not null,
  phone text not null,
  email text,
  whatsapp_number text,
  pin_hash text,
  note text,
  created_at timestamptz default now()
);

create table if not exists online_orders (
  id text primary key,
  customer_id text,
  customer_name text not null,
  phone text not null,
  email text,
  whatsapp_number text,
  address_note text,
  delivery_type text not null,
  payment_preference text default 'cash_upi',
  items jsonb not null,
  total numeric not null,
  status text not null default 'pending',
  created_at timestamptz default now()
);

alter table store_snapshot enable row level security;
alter table customers enable row level security;
alter table online_orders enable row level security;

drop policy if exists "Allow anon read/write store_snapshot" on store_snapshot;
create policy "Allow anon read/write store_snapshot" on store_snapshot for all using (true) with check (true);

drop policy if exists "Allow anon read/write customers" on customers;
create policy "Allow anon read/write customers" on customers for all using (true) with check (true);

drop policy if exists "Allow anon read/write online_orders" on online_orders;
create policy "Allow anon read/write online_orders" on online_orders for all using (true) with check (true);
`;

function getEnvSupabase(): { url: string; key: string } {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';
  return { url: url.trim(), key: key.trim() };
}

export function resolveCloudConfig(settings: ShopSettings): { url: string; key: string } | null {
  const env = getEnvSupabase();
  const url = (settings.supabaseUrl?.trim() || env.url).replace(/\/+$/, '');
  const key = settings.supabaseAnonKey?.trim() || env.key;
  if (!url || !key) return null;
  return { url, key };
}

export function isCloudConfigured(settings: ShopSettings): boolean {
  return resolveCloudConfig(settings) !== null;
}

function getHeaders(key: string): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };
}

export async function pushSnapshotToSupabase(state: StoreState): Promise<void> {
  const cfg = resolveCloudConfig(state.settings);
  if (!cfg) return;
  const res = await fetch(`${cfg.url}/rest/v1/store_snapshot`, {
    method: 'POST',
    headers: getHeaders(cfg.key),
    body: JSON.stringify({
      id: 'primary',
      data: state,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Cloud sync failed (${res.status})`);
  }
}

export async function pullSnapshotFromSupabase(
  settings: ShopSettings
): Promise<StoreState | null> {
  const cfg = resolveCloudConfig(settings);
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/rest/v1/store_snapshot?id=eq.primary&select=data`, {
    headers: getHeaders(cfg.key),
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ data: StoreState }>;
  return rows[0]?.data ?? null;
}

export async function upsertCustomerInSupabase(
  settings: ShopSettings,
  customer: Customer
): Promise<void> {
  const cfg = resolveCloudConfig(settings);
  if (!cfg) return;
  await fetch(`${cfg.url}/rest/v1/customers`, {
    method: 'POST',
    headers: getHeaders(cfg.key),
    body: JSON.stringify({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email ?? null,
      whatsapp_number: customer.whatsappNumber ?? customer.phone,
      pin_hash: customer.password ?? null,
      note: customer.note,
      created_at: customer.createdAt,
    }),
  });
}

export async function pullCustomersFromSupabase(settings: ShopSettings): Promise<Customer[]> {
  const cfg = resolveCloudConfig(settings);
  if (!cfg) return [];
  const res = await fetch(`${cfg.url}/rest/v1/customers?select=*&order=created_at.desc&limit=500`, {
    headers: getHeaders(cfg.key),
  });
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    id: string;
    name: string;
    phone: string;
    email?: string | null;
    whatsapp_number?: string | null;
    pin_hash?: string | null;
    note?: string | null;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    email: r.email ?? undefined,
    whatsappNumber: r.whatsapp_number ?? undefined,
    password: r.pin_hash ?? undefined,
    note: r.note ?? '',
    createdAt: r.created_at,
  }));
}

export async function pullOnlineOrdersFromSupabase(
  settings: ShopSettings
): Promise<OnlineOrder[]> {
  const cfg = resolveCloudConfig(settings);
  if (!cfg) return [];
  const res = await fetch(
    `${cfg.url}/rest/v1/online_orders?select=*&order=created_at.desc&limit=100`,
    { headers: getHeaders(cfg.key) }
  );
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    id: string;
    customer_id?: string;
    customer_name: string;
    phone: string;
    email?: string;
    whatsapp_number?: string;
    address_note?: string;
    delivery_type: 'pickup' | 'delivery';
    payment_preference?: OnlineOrder['paymentPreference'];
    items: OnlineOrder['items'];
    total: number;
    status: OnlineOrder['status'];
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    phone: r.phone,
    email: r.email,
    whatsappNumber: r.whatsapp_number,
    addressNote: r.address_note ?? '',
    deliveryType: r.delivery_type,
    paymentPreference: r.payment_preference ?? 'cash_upi',
    items: r.items,
    total: Number(r.total),
    status: r.status,
    createdAt: r.created_at,
  }));
}

export async function pushOnlineOrderToSupabase(
  settings: ShopSettings,
  order: OnlineOrder
): Promise<void> {
  const cfg = resolveCloudConfig(settings);
  if (!cfg) return;
  await fetch(`${cfg.url}/rest/v1/online_orders`, {
    method: 'POST',
    headers: getHeaders(cfg.key),
    body: JSON.stringify({
      id: order.id,
      customer_id: order.customerId,
      customer_name: order.customerName,
      phone: order.phone,
      email: order.email,
      whatsapp_number: order.whatsappNumber,
      address_note: order.addressNote,
      delivery_type: order.deliveryType,
      payment_preference: order.paymentPreference ?? 'cash_upi',
      items: order.items,
      total: order.total,
      status: order.status,
      created_at: order.createdAt,
    }),
  });
}

export async function updateOnlineOrderStatusInSupabase(
  settings: ShopSettings,
  orderId: string,
  status: OnlineOrder['status']
): Promise<void> {
  const cfg = resolveCloudConfig(settings);
  if (!cfg) return;
  await fetch(`${cfg.url}/rest/v1/online_orders?id=eq.${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: getHeaders(cfg.key),
    body: JSON.stringify({ status }),
  });
}
