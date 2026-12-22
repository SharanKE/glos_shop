import { useMemo, useRef, useState } from 'react';
import { ShoppingBag, Check, PackageCheck, Plus, Minus, Receipt, MessageCircle, LogOut } from 'lucide-react';
import type { BillItem, Customer, OnlineOrder, Product, ProductVariant, ShopSettings } from '../types';
import {
  formatDateShort,
  formatINR,
  getCartLineKey,
  getProductPriceSummary,
  normalizeIndianPhone,
  useDialogLightDismiss,
} from '../utils';
import { getProductPhoto } from '../itemPhotos';

interface StorefrontViewProps {
  settings: ShopSettings;
  products: Product[];
  orders: OnlineOrder[];
  customerOnly?: boolean;
  loggedInCustomer?: Customer | null;
  customerDueBalance?: number;
  onLogoutCustomer?: () => void;
  onSubmitOrder: (order: Omit<OnlineOrder, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateOrderStatus: (orderId: string, status: OnlineOrder['status']) => void;
  onLoadOrderToBill: (order: OnlineOrder) => void;
}

export function StorefrontView({
  settings,
  products,
  orders,
  customerOnly = false,
  loggedInCustomer = null,
  customerDueBalance = 0,
  onLogoutCustomer,
  onSubmitOrder,
  onUpdateOrderStatus,
  onLoadOrderToBill,
}: StorefrontViewProps) {
  const [subTab, setSubTab] = useState<'orders' | 'customer-preview'>(
    customerOnly ? 'customer-preview' : 'orders'
  );
  const [basket, setBasket] = useState<BillItem[]>([]);
  const [custName, setCustName] = useState(loggedInCustomer?.name ?? '');
  const [custPhone, setCustPhone] = useState(loggedInCustomer?.phone ?? '');
  const [custEmail, setCustEmail] = useState(loggedInCustomer?.email ?? '');
  const [custWhatsapp, setCustWhatsapp] = useState(
    loggedInCustomer?.whatsappNumber ?? loggedInCustomer?.phone ?? ''
  );
  const [addressNote, setAddressNote] = useState(loggedInCustomer?.note ?? '');
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
  const [orderPlacedMsg, setOrderPlacedMsg] = useState('');

  const variantDialogRef = useRef<HTMLDialogElement | null>(null);
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);
  useDialogLightDismiss(variantDialogRef, () => setPickerProduct(null));

  const basketTotal = useMemo(
    () => Math.round(basket.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100,
    [basket]
  );

  function addLineToBasket(item: Omit<BillItem, 'qty'>) {
    setOrderPlacedMsg('');
    const key = getCartLineKey(item.productId, item.variantId);
    setBasket((prev) => {
      const found = prev.find((i) => getCartLineKey(i.productId, i.variantId) === key);
      if (found) {
        return prev.map((i) =>
          getCartLineKey(i.productId, i.variantId) === key ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { ...item, qty: 1 }];
    });
  }

  function addToBasket(p: Product) {
    if (p.variants && p.variants.length > 0) {
      setPickerProduct(p);
      variantDialogRef.current?.showModal();
      return;
    }
    addLineToBasket({ productId: p.id, name: p.name, unit: p.unit, price: p.price });
  }

  function pickVariant(p: Product, v: ProductVariant) {
    addLineToBasket({ productId: p.id, variantId: v.id, name: v.name, unit: v.unit, price: v.price });
    variantDialogRef.current?.close();
    setPickerProduct(null);
  }

  function changeBasketQty(lineKey: string, delta: number) {
    setBasket((prev) =>
      prev
        .map((i) =>
          getCartLineKey(i.productId, i.variantId) === lineKey ? { ...i, qty: i.qty + delta } : i
        )
        .filter((i) => i.qty > 0)
    );
  }

  function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    const resolvedName = loggedInCustomer?.name || custName.trim();
    const resolvedPhone = loggedInCustomer?.phone || custPhone.trim();
    if (basket.length === 0 || !resolvedName || !resolvedPhone) return;
    onSubmitOrder({
      customerId: loggedInCustomer?.id,
      customerName: resolvedName,
      phone: resolvedPhone,
      email: loggedInCustomer?.email || custEmail.trim() || undefined,
      whatsappNumber: loggedInCustomer?.whatsappNumber || custWhatsapp.trim() || resolvedPhone,
      addressNote: addressNote.trim() || loggedInCustomer?.note || '',
      deliveryType,
      items: basket,
      total: basketTotal,
    });
    setBasket([]);
    if (!loggedInCustomer) {
      setCustName('');
      setCustPhone('');
      setCustEmail('');
      setCustWhatsapp('');
      setAddressNote('');
    }
    setOrderPlacedMsg('Order sent to the store account!');
  }

  const myOrders = useMemo(() => {
    if (!loggedInCustomer) return [];
    return orders.filter(
      (o) => o.customerId === loggedInCustomer.id || o.phone === loggedInCustomer.phone
    );
  }, [orders, loggedInCustomer]);

  return (
    <div className="storefront-page">
      {!customerOnly && (
        <div className="subtab-bar">
          <button
            type="button"
            className={`pill ${subTab === 'orders' ? 'active' : ''}`}
            onClick={() => setSubTab('orders')}
          >
            Counter Orders Queue ({orders.filter((o) => o.status !== 'completed').length})
          </button>
          <button
            type="button"
            className={`pill ${subTab === 'customer-preview' ? 'active' : ''}`}
            onClick={() => setSubTab('customer-preview')}
          >
            Customer Website Preview
          </button>
        </div>
      )}

      {subTab === 'orders' ? (
        <section className="panel">
          <h2>Online Customer Orders</h2>
          <p className="muted">
            Orders placed by village customers from their phones appear here when connected.
          </p>
          <div className="due-list">
            {orders.length === 0 ? (
              <p className="empty-hint">No online orders yet.</p>
            ) : (
              orders.map((order) => (
                <article key={order.id} className="due-card">
                  <div className="due-card-main">
                    <div>
                      <h3>
                        {order.customerName} ({order.phone})
                      </h3>
                      <p className="muted">
                        {order.deliveryType === 'pickup' ? 'Shop Pickup' : 'Home Delivery'}
                        {order.addressNote ? ` • ${order.addressNote}` : ''} •{' '}
                        {formatDateShort(order.createdAt)}
                      </p>
                      {(order.email || order.whatsappNumber) && (
                        <p className="muted">
                          {order.whatsappNumber ? `WhatsApp: ${order.whatsappNumber}` : ''}
                          {order.email ? ` • ${order.email}` : ''}
                        </p>
                      )}
                      <p className="order-items-line">
                        {order.items.map((i) => `${i.name} × ${i.qty} ${i.unit}`).join(', ')}
                      </p>
                    </div>
                    <div className="due-amount-block">
                      <span className={`status-pill ${order.status}`}>{order.status}</span>
                      <strong>{formatINR(order.total)}</strong>
                    </div>
                  </div>
                  <div className="due-card-actions">
                    {order.status !== 'completed' && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => onLoadOrderToBill(order)}
                      >
                        <Receipt size={15} aria-hidden="true" /> Load into Billing
                      </button>
                    )}
                    {(order.whatsappNumber || order.phone) && (
                      <a
                        href={`https://wa.me/${normalizeIndianPhone(
                          order.whatsappNumber || order.phone
                        )}?text=${encodeURIComponent(
                          `Namaste ${order.customerName} ji, your order of ${formatINR(
                            order.total
                          )} at ${settings.shopName} is ${order.status}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-whatsapp btn-sm"
                      >
                        <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                      </a>
                    )}
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => onUpdateOrderStatus(order.id, 'packed')}
                      >
                        <PackageCheck size={15} aria-hidden="true" /> Mark Packed
                      </button>
                    )}
                    {order.status !== 'completed' && (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => onUpdateOrderStatus(order.id, 'completed')}
                      >
                        <Check size={15} aria-hidden="true" /> Mark Completed
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      ) : (
        <div className="billing-grid">
          <section className="panel">
            <div className="storefront-banner">
              <div className="panel-header">
                <div>
                  <h2>{settings.shopName}</h2>
                  <p className="muted">{settings.address}</p>
                </div>
                {loggedInCustomer && onLogoutCustomer && (
                  <button type="button" className="btn-secondary btn-sm" onClick={onLogoutCustomer}>
                    <LogOut size={14} aria-hidden="true" /> Logout ({loggedInCustomer.name})
                  </button>
                )}
              </div>
              {loggedInCustomer && (
                <div className="customer-profile-strip">
                  <span>
                    <strong>{loggedInCustomer.name}</strong> • {loggedInCustomer.phone}
                    {loggedInCustomer.whatsappNumber
                      ? ` • WA: ${loggedInCustomer.whatsappNumber}`
                      : ''}
                    {loggedInCustomer.email ? ` • ${loggedInCustomer.email}` : ''}
                  </span>
                  {customerDueBalance > 0 && (
                    <span className="stock-tag low">
                      Pending Udhaar: {formatINR(customerDueBalance)}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="product-grid">
              {products.map((p) => (
                <div key={p.id} className="product-card static-card">
                  <img
                    src={getProductPhoto(p)}
                    alt={p.name}
                    width={120}
                    height={90}
                    className="product-photo"
                  />
                  <div className="product-name">
                    {p.name}
                    {p.variants && p.variants.length > 0 && (
                      <span className="variant-pill">{p.variants.length} brands/packs</span>
                    )}
                  </div>
                  <div className="product-meta">
                    <span className="product-price">{getProductPriceSummary(p)}</span>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => addToBasket(p)}
                    >
                      <Plus size={14} aria-hidden="true" />{' '}
                      {p.variants && p.variants.length > 0 ? 'Choose' : 'Add'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <h2>
              <ShoppingBag size={18} aria-hidden="true" /> Customer Basket
            </h2>
            {orderPlacedMsg && (
              <div className="success-banner" role="status">
                {orderPlacedMsg}
              </div>
            )}
            <div className="cart-list">
              {basket.length === 0 ? (
                <p className="empty-hint">Add items to test placing a customer order.</p>
              ) : (
                basket.map((item) => {
                  const key = getCartLineKey(item.productId, item.variantId);
                  return (
                    <div key={key} className="cart-row">
                      <div className="cart-item-info">
                        <div className="cart-item-name">{item.name}</div>
                        <div className="cart-item-sub">{formatINR(item.price)}</div>
                      </div>
                      <div className="qty-controls">
                        <button
                          type="button"
                          aria-label={`Decrease ${item.name}`}
                          onClick={() => changeBasketQty(key, -1)}
                        >
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <span>{item.qty}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${item.name}`}
                          onClick={() => changeBasketQty(key, 1)}
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="cart-line-total">{formatINR(item.price * item.qty)}</div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="bill-total-box">
              <span>Order Total</span>
              <strong>{formatINR(basketTotal)}</strong>
            </div>

            <form className="modal-form" onSubmit={handlePlaceOrder}>
              {!loggedInCustomer && (
                <>
                  <input
                    type="text"
                    required
                    placeholder="Your Name *"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    aria-label="Customer name"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    placeholder="Phone Number *"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    aria-label="Customer phone number"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    aria-label="Customer email"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder="WhatsApp Number (if different)"
                    value={custWhatsapp}
                    onChange={(e) => setCustWhatsapp(e.target.value)}
                    aria-label="Customer WhatsApp number"
                  />
                </>
              )}
              <select
                value={deliveryType}
                onChange={(e) => setDeliveryType(e.target.value as 'pickup' | 'delivery')}
                aria-label="Delivery type"
              >
                <option value="pickup">I will pick up from shop</option>
                <option value="delivery">Deliver to my home</option>
              </select>
              <input
                type="text"
                placeholder="House / Landmark note"
                value={addressNote}
                onChange={(e) => setAddressNote(e.target.value)}
                aria-label="Address or landmark"
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={basket.length === 0}
              >
                Send Order to Store ({formatINR(basketTotal)})
              </button>
            </form>

            {loggedInCustomer && myOrders.length > 0 && (
              <div className="my-orders-box">
                <h3>My Order Requests ({myOrders.length})</h3>
                <ul className="ledger-list">
                  {myOrders.slice(0, 5).map((o) => (
                    <li key={o.id} className="ledger-item">
                      <div>
                        <strong>{formatDateShort(o.createdAt)}</strong> • {formatINR(o.total)}
                        <div className="muted">
                          {o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}
                        </div>
                      </div>
                      <span className={`status-pill ${o.status}`}>{o.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      <dialog
        ref={variantDialogRef}
        closedby="any"
        aria-labelledby="store-variant-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="store-variant-title">
            {pickerProduct ? `Choose ${pickerProduct.name}` : 'Choose Option'}
          </h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => variantDialogRef.current?.close()}
          >
            Close
          </button>
        </div>
        {pickerProduct && (
          <div className="variant-picker-grid">
            {pickerProduct.variants?.map((v) => (
              <button
                key={v.id}
                type="button"
                className="variant-choice-btn"
                onClick={() => pickVariant(pickerProduct, v)}
              >
                <strong>{v.name}</strong>
                <span className="variant-choice-price">
                  {formatINR(v.price)} / {v.unit}
                </span>
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
}
