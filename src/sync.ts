import type { OnlineOrder, ShopSettings, StoreState } from './types';

export const SUPABASE_SQL_SETUP = `-- Run this in your Supabase SQL Editor (https://supabase.com)
create table if not exists store_snapshot (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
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
  items jsonb not null,
  total numeric not null,
  status text not null default 'pending',
  created_at timestamptz default now()
);

alter table store_snapshot enable row level security;
alter table online_orders enable row level security;

create policy "Allow anon read/write store_snapshot" on store_snapshot for all using (true) with check (true);
create policy "Allow anon read/write online_orders" on online_orders for all using (true) with check (true);
`;

export function isCloudConfigured(settings: ShopSettings): boolean {
  return Boolean(settings.supabaseUrl?.trim() && settings.supabaseAnonKey?.trim());
}

function getHeaders(settings: ShopSettings): HeadersInit {
  const key = settings.supabaseAnonKey?.trim() ?? '';
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };
}

export async function pushSnapshotToSupabase(state: StoreState): Promise<void> {
  if (!isCloudConfigured(state.settings)) return;
  const baseUrl = state.settings.supabaseUrl!.trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/rest/v1/store_snapshot`, {
    method: 'POST',
    headers: getHeaders(state.settings),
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

export async function pullOnlineOrdersFromSupabase(
  settings: ShopSettings
): Promise<OnlineOrder[]> {
  if (!isCloudConfigured(settings)) return [];
  const baseUrl = settings.supabaseUrl!.trim().replace(/\/+$/, '');
  const res = await fetch(
    `${baseUrl}/rest/v1/online_orders?select=*&order=created_at.desc&limit=50`,
    { headers: getHeaders(settings) }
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
  if (!isCloudConfigured(settings)) return;
  const baseUrl = settings.supabaseUrl!.trim().replace(/\/+$/, '');
  await fetch(`${baseUrl}/rest/v1/online_orders`, {
    method: 'POST',
    headers: getHeaders(settings),
    body: JSON.stringify({
      id: order.id,
      customer_id: order.customerId,
      customer_name: order.customerName,
      phone: order.phone,
      email: order.email,
      whatsapp_number: order.whatsappNumber,
      address_note: order.addressNote,
      delivery_type: order.deliveryType,
      items: order.items,
      total: order.total,
      status: order.status,
      created_at: order.createdAt,
    }),
  });
}
