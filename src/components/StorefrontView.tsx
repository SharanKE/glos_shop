import { useMemo, useRef, useState } from 'react';
import {
  ShoppingBag,
  Check,
  PackageCheck,
  Plus,
  Minus,
  Receipt,
  MessageCircle,
  LogOut,
  Search,
  LayoutGrid,
  Home,
  RotateCcw,
  ArrowLeft,
  Truck,
} from 'lucide-react';
import type {
  BillItem,
  Customer,
  OnlineOrder,
  OrderPaymentPreference,
  Product,
  ProductVariant,
  ShopSettings,
} from '../types';
import {
  formatDateShort,
  formatINR,
  getCartLineKey,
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
  onRequestCustomerLogin?: () => void;
  onRequestStoreLogin?: () => void;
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
  onRequestCustomerLogin,
  onRequestStoreLogin,
  onSubmitOrder,
  onUpdateOrderStatus,
  onLoadOrderToBill,
}: StorefrontViewProps) {
  const [subTab, setSubTab] = useState<'orders' | 'customer-preview'>(
    customerOnly ? 'customer-preview' : 'orders'
  );
  const [orderFilter, setOrderFilter] = useState<'pending' | 'packed' | 'completed' | 'all'>('all');

  // Customer app navigation: 'home' (categories + all), 'category' (sidebar + 2-col grid), 'my-orders'
  const [custScreen, setCustScreen] = useState<'home' | 'category' | 'my-orders'>('home');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [basket, setBasket] = useState<BillItem[]>([]);
  const [custName, setCustName] = useState(loggedInCustomer?.name ?? '');
  const [custPhone, setCustPhone] = useState(loggedInCustomer?.phone ?? '');
  const [custEmail, setCustEmail] = useState(loggedInCustomer?.email ?? '');
  const [custWhatsapp, setCustWhatsapp] = useState(
    loggedInCustomer?.whatsappNumber ?? loggedInCustomer?.phone ?? ''
  );
  const [addressNote, setAddressNote] = useState(loggedInCustomer?.note ?? '');
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('delivery');
  const [paymentPreference, setPaymentPreference] = useState<OrderPaymentPreference>('cash_upi');
  const [orderPlacedMsg, setOrderPlacedMsg] = useState('');
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<Record<string, string>>({});

  const variantDialogRef = useRef<HTMLDialogElement | null>(null);
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);
  const checkoutDialogRef = useRef<HTMLDialogElement | null>(null);

  useDialogLightDismiss(variantDialogRef, () => setPickerProduct(null));
  useDialogLightDismiss(checkoutDialogRef, () => {});

  const categories = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      if (!map.has(p.category)) {
        map.set(p.category, p);
      }
    }
    return Array.from(map.entries()).map(([name, sample]) => ({
      name,
      photo: getProductPhoto(sample),
      count: products.filter((p) => p.category === name).length,
    }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = activeCategory === 'All' || p.category === activeCategory;
      if (!q) return matchesCat;
      const matchesParent = p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      const matchesVariant = p.variants?.some((v) => v.name.toLowerCase().includes(q)) ?? false;
      return matchesCat && (matchesParent || matchesVariant);
    });
  }, [products, activeCategory, searchQuery]);

  const basketCount = useMemo(
    () => basket.reduce((sum, item) => sum + item.qty, 0),
    [basket]
  );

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

  function getActiveVariant(p: Product): ProductVariant | undefined {
    if (!p.variants || p.variants.length === 0) return undefined;
    const chosenId = selectedVariantByProduct[p.id];
    return p.variants.find((v) => v.id === chosenId) ?? p.variants[0];
  }

  function getActiveLineKey(p: Product): string {
    const activeVar = getActiveVariant(p);
    return getCartLineKey(p.id, activeVar?.id);
  }

  function getActiveQtyInBasket(p: Product): number {
    const key = getActiveLineKey(p);
    return basket.find((i) => getCartLineKey(i.productId, i.variantId) === key)?.qty ?? 0;
  }

  function addActiveProduct(p: Product) {
    const activeVar = getActiveVariant(p);
    if (activeVar) {
      addLineToBasket({
        productId: p.id,
        variantId: activeVar.id,
        name: activeVar.name,
        unit: activeVar.unit,
        price: activeVar.price,
      });
      return;
    }
    addLineToBasket({ productId: p.id, name: p.name, unit: p.unit, price: p.price });
  }

  function openAllVarieties(p: Product) {
    setPickerProduct(p);
    variantDialogRef.current?.showModal();
  }

  function pickVariant(p: Product, v: ProductVariant) {
    setSelectedVariantByProduct((prev) => ({ ...prev, [p.id]: v.id }));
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

  function renderCustomerCard(p: Product) {
    const activeVar = getActiveVariant(p);
    const activeKey = getActiveLineKey(p);
    const activeQty = getActiveQtyInBasket(p);
    const activePrice = activeVar ? activeVar.price : p.price;
    const activeUnit = activeVar ? activeVar.unit : p.unit;
    const variants = p.variants ?? [];

    return (
      <article key={p.id} className="cust-item-card">
        <div className="cust-item-media">
          <img src={getProductPhoto(p)} alt={p.name} width={160} height={120} />
          {activeQty > 0 ? (
            <div className="cust-stepper-fab">
              <button
                type="button"
                aria-label={`Decrease ${activeVar?.name ?? p.name}`}
                onClick={() => changeBasketQty(activeKey, -1)}
              >
                <Minus size={14} aria-hidden="true" />
              </button>
              <span>{activeQty}</span>
              <button
                type="button"
                aria-label={`Increase ${activeVar?.name ?? p.name}`}
                onClick={() => addActiveProduct(p)}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="cust-add-fab"
              onClick={() => addActiveProduct(p)}
              aria-label={`Add ${activeVar?.name ?? p.name}`}
            >
              <Plus size={16} aria-hidden="true" /> ADD
            </button>
          )}
        </div>

        <div className="cust-item-body">
          <div className="cust-item-price">
            {formatINR(activePrice)} <span className="cust-unit-inline">/ {activeUnit}</span>
          </div>
          <h4 className="cust-item-title">{p.name}</h4>

          {variants.length > 0 && (
            <div className="cust-variety-chips">
              {variants.slice(0, 3).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`cust-var-chip ${activeVar?.id === v.id ? 'active' : ''}`}
                  onClick={() =>
                    setSelectedVariantByProduct((prev) => ({ ...prev, [p.id]: v.id }))
                  }
                >
                  {v.name.replace(/\s*\(.*?\)/g, '')}
                </button>
              ))}
              {variants.length > 3 && (
                <button
                  type="button"
                  className="cust-var-chip more"
                  onClick={() => openAllVarieties(p)}
                >
                  +{variants.length - 3} more
                </button>
              )}
            </div>
          )}
        </div>
      </article>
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
      paymentPreference,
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
    checkoutDialogRef.current?.close();
    setOrderPlacedMsg('Order sent to Eshwar Store! We will pack it shortly.');
    setCustScreen('my-orders');
  }

  const myOrders = useMemo(() => {
    if (!loggedInCustomer) return [];
    return orders.filter(
      (o) => o.customerId === loggedInCustomer.id || o.phone === loggedInCustomer.phone
    );
  }, [orders, loggedInCustomer]);

  function openCategoryBrowse(categoryName: string) {
    setActiveCategory(categoryName);
    setCustScreen('category');
  }

  const filteredOrders = useMemo(() => {
    const list = orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter);
    const rank = { pending: 0, packed: 1, completed: 2 };
    return [...list].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [orders, orderFilter]);

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const packedOrdersCount = orders.filter((o) => o.status === 'packed').length;
  const completedOrdersCount = orders.filter((o) => o.status === 'completed').length;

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
          <div className="panel-header">
            <div>
              <h2>Online Customer Orders</h2>
              <p className="muted">
                Pending orders appear at the top with each item on its own line for easy packing.
              </p>
            </div>
            <div className="pill-row">
              <button
                type="button"
                className={`pill ${orderFilter === 'all' ? 'active' : ''}`}
                onClick={() => setOrderFilter('all')}
              >
                All ({orders.length})
              </button>
              <button
                type="button"
                className={`pill ${orderFilter === 'pending' ? 'active' : ''}`}
                onClick={() => setOrderFilter('pending')}
              >
                Pending ({pendingOrdersCount})
              </button>
              <button
                type="button"
                className={`pill ${orderFilter === 'packed' ? 'active' : ''}`}
                onClick={() => setOrderFilter('packed')}
              >
                Packed ({packedOrdersCount})
              </button>
              <button
                type="button"
                className={`pill ${orderFilter === 'completed' ? 'active' : ''}`}
                onClick={() => setOrderFilter('completed')}
              >
                Completed ({completedOrdersCount})
              </button>
            </div>
          </div>

          <div className="due-list">
            {filteredOrders.length === 0 ? (
              <p className="empty-hint">No orders in this filter.</p>
            ) : (
              filteredOrders.map((order) => (
                <article key={order.id} className={`order-card-v2 status-${order.status}`}>
                  <div className="order-card-top">
                    <div className="order-customer-info">
                      <div className="order-title-row">
                        <h3>{order.customerName}</h3>
                        <span className="order-phone-chip">{order.phone}</span>
                        <span className={`delivery-chip ${order.deliveryType}`}>
                          {order.deliveryType === 'pickup' ? 'Shop Pickup' : 'Home Delivery'}
                        </span>
                        <span
                          className={`delivery-chip ${
                            order.paymentPreference === 'udhaar_request' ? 'udhaar-req' : 'pickup'
                          }`}
                        >
                          {order.paymentPreference === 'udhaar_request'
                            ? 'Requesting Udhaar'
                            : 'Pay Cash / UPI'}
                        </span>
                      </div>
                      <p className="muted">
                        {formatDateShort(order.createdAt)}
                        {order.addressNote ? ` • ${order.addressNote}` : ''}
                        {order.whatsappNumber ? ` • WA: ${order.whatsappNumber}` : ''}
                        {order.email ? ` • ${order.email}` : ''}
                      </p>
                    </div>
                    <div className="order-total-col">
                      <span className={`status-pill ${order.status}`}>{order.status}</span>
                      <strong className="order-total-amount">{formatINR(order.total)}</strong>
                    </div>
                  </div>

                  {/* Clear Item-by-Item Packing List */}
                  <ul className="order-items-table">
                    {order.items.map((item, idx) => {
                      const prod = products.find((p) => p.id === item.productId);
                      return (
                        <li key={`${order.id}-${item.productId}-${idx}`} className="order-item-row">
                          <div className="order-item-left">
                            {prod && (
                              <img
                                src={getProductPhoto(prod)}
                                alt=""
                                width={40}
                                height={30}
                                className="order-item-thumb"
                              />
                            )}
                            <span className="order-item-name">{item.name}</span>
                          </div>
                          <div className="order-item-right">
                            <span className="order-qty-badge">
                              {item.qty} {item.unit}
                            </span>
                            <strong className="order-line-price">
                              {formatINR(item.price * item.qty)}
                            </strong>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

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
        <div className="cust-app">
          {/* Top Delivery Banner & Profile */}
          <div className="cust-hero-bar">
            <div className="cust-hero-top">
              <div>
                <h2>{settings.shopName}</h2>
                <p className="muted">{settings.address}</p>
              </div>
              <div className="row-actions">
                {loggedInCustomer && onLogoutCustomer ? (
                  <button type="button" className="btn-secondary btn-sm" onClick={onLogoutCustomer}>
                    <LogOut size={14} aria-hidden="true" /> {loggedInCustomer.name}
                  </button>
                ) : (
                  <>
                    {onRequestCustomerLogin && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={onRequestCustomerLogin}
                      >
                        Sign In / Register
                      </button>
                    )}
                    {onRequestStoreLogin && (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={onRequestStoreLogin}
                      >
                        Store Login
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {customerDueBalance > 0 && (
              <div className="cust-due-strip">
                <span>Pending Udhaar Balance:</span>
                <strong>{formatINR(customerDueBalance)}</strong>
              </div>
            )}

            <search className="cust-search-box">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim() && custScreen === 'my-orders') {
                    setCustScreen('home');
                  }
                }}
                placeholder="Search 'Basmati Rice', 'Good Day', 'Oil'..."
                aria-label="Search store items"
              />
            </search>
          </div>

          {orderPlacedMsg && (
            <div className="success-banner" role="status">
              <Check size={18} aria-hidden="true" />
              <strong>{orderPlacedMsg}</strong>
            </div>
          )}

          {/* Screen 1: Home / Visual Categories + Popular Items */}
          {custScreen === 'home' && (
            <div className="cust-home-sections">
              {!searchQuery.trim() && (
                <section className="cust-section">
                  <div className="cust-section-head">
                    <h3>Shop by Category</h3>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => openCategoryBrowse('All')}
                    >
                      View All →
                    </button>
                  </div>
                  <div className="cust-cat-grid">
                    {categories.map((cat) => (
                      <button
                        key={cat.name}
                        type="button"
                        className="cust-cat-tile"
                        onClick={() => openCategoryBrowse(cat.name)}
                      >
                        <div className="cust-cat-img-wrap">
                          <img src={cat.photo} alt={cat.name} width={96} height={72} />
                        </div>
                        <span>{cat.name}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="cust-section">
                <div className="cust-section-head">
                  <h3>{searchQuery.trim() ? 'Search Results' : 'All Grocery Items'}</h3>
                  <span className="badge">{filteredProducts.length} items</span>
                </div>
                <div className="cust-product-grid">
                  {filteredProducts.map((p) => renderCustomerCard(p))}
                </div>
              </section>
            </div>
          )}

          {/* Screen 2: Instamart-Style Left Category Sidebar + 2-Col Product Grid */}
          {custScreen === 'category' && (
            <section className="cust-cat-browser">
              <div className="cust-cat-topbar">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => {
                    setActiveCategory('All');
                    setCustScreen('home');
                  }}
                >
                  <ArrowLeft size={16} aria-hidden="true" /> Back
                </button>
                <h3>{activeCategory === 'All' ? 'All Categories' : activeCategory}</h3>
              </div>

              <div className="cust-split-layout">
                <aside className="cust-sidebar" aria-label="Categories">
                  <button
                    type="button"
                    className={`cust-side-item ${activeCategory === 'All' ? 'active' : ''}`}
                    onClick={() => setActiveCategory('All')}
                  >
                    <LayoutGrid size={22} aria-hidden="true" />
                    <span>All</span>
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      className={`cust-side-item ${activeCategory === cat.name ? 'active' : ''}`}
                      onClick={() => setActiveCategory(cat.name)}
                    >
                      <img src={cat.photo} alt="" width={44} height={36} />
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </aside>

                <div className="cust-product-grid">
                  {filteredProducts.map((p) => renderCustomerCard(p))}
                </div>
              </div>
            </section>
          )}

          {/* Screen 3: My Orders */}
          {custScreen === 'my-orders' && (
            <section className="panel">
              <h2>My Order Requests</h2>
              {!loggedInCustomer ? (
                <div className="empty-state">
                  <p>Sign in with your Phone Number &amp; 4-digit PIN to view your orders.</p>
                  {onRequestCustomerLogin && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={onRequestCustomerLogin}
                    >
                      Sign In / Register
                    </button>
                  )}
                </div>
              ) : myOrders.length === 0 ? (
                <p className="empty-hint">You haven&apos;t placed any orders yet.</p>
              ) : (
                <ul className="ledger-list">
                  {myOrders.map((o) => (
                    <li key={o.id} className="ledger-item">
                      <div>
                        <strong>{formatDateShort(o.createdAt)}</strong> •{' '}
                        {o.deliveryType === 'delivery' ? 'Home Delivery' : 'Shop Pickup'}
                        <div className="muted">
                          {o.items.map((i) => `${i.name} × ${i.qty} ${i.unit}`).join(', ')}
                        </div>
                      </div>
                      <div className="ledger-amounts">
                        <strong>{formatINR(o.total)}</strong>
                        <span className={`status-pill ${o.status}`}>{o.status}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Sticky Free Delivery + Cart Bar + Bottom Nav */}
          <div className="cust-sticky-footer">
            {basketCount > 0 ? (
              <button
                type="button"
                className="cust-cart-bar"
                onClick={() => checkoutDialogRef.current?.showModal()}
              >
                <div>
                  <strong>
                    {basketCount} item{basketCount > 1 ? 's' : ''} • {formatINR(basketTotal)}
                  </strong>
                  <div className="cust-cart-sub">Tap to review basket &amp; send order</div>
                </div>
                <span className="cust-cart-cta">
                  <ShoppingBag size={18} aria-hidden="true" /> View Basket →
                </span>
              </button>
            ) : (
              <div className="cust-promo-strip">
                <Truck size={15} aria-hidden="true" />
                <span>
                  <strong>FREE DELIVERY</strong> around {settings.address}
                </span>
              </div>
            )}

            <nav className="cust-bottom-nav" aria-label="Customer navigation">
              <button
                type="button"
                className={custScreen === 'home' ? 'active' : ''}
                onClick={() => {
                  setActiveCategory('All');
                  setCustScreen('home');
                }}
              >
                <Home size={18} aria-hidden="true" />
                <span>Home</span>
              </button>
              <button
                type="button"
                className={custScreen === 'category' ? 'active' : ''}
                onClick={() => openCategoryBrowse(categories[0]?.name ?? 'All')}
              >
                <LayoutGrid size={18} aria-hidden="true" />
                <span>Categories</span>
              </button>
              <button
                type="button"
                className={custScreen === 'my-orders' ? 'active' : ''}
                onClick={() => setCustScreen('my-orders')}
              >
                <RotateCcw size={18} aria-hidden="true" />
                <span>My Orders ({myOrders.length})</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Brand / Pack Picker Modal */}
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

      {/* Customer Basket & Checkout Modal */}
      <dialog
        ref={checkoutDialogRef}
        closedby="any"
        aria-labelledby="checkout-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="checkout-dialog-title">Your Basket ({basketCount} items)</h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => checkoutDialogRef.current?.close()}
          >
            Close
          </button>
        </div>

        <div className="cart-list">
          {basket.map((item) => {
            const key = getCartLineKey(item.productId, item.variantId);
            return (
              <div key={key} className="cart-row-wrap">
                <div className="cart-row">
                  <div className="cart-item-info">
                    <div className="cart-item-name">{item.name}</div>
                    <div className="cart-item-sub">
                      {formatINR(item.price)} / {item.unit}
                    </div>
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
              </div>
            );
          })}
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
            <option value="delivery">Deliver to my home</option>
            <option value="pickup">I will pick up from shop</option>
          </select>
          <select
            value={paymentPreference}
            onChange={(e) => setPaymentPreference(e.target.value as OrderPaymentPreference)}
            aria-label="Payment preference"
          >
            <option value="cash_upi">Pay on Delivery / Pickup (Cash or UPI QR)</option>
            <option value="udhaar_request">Request Udhaar (Store Approves)</option>
          </select>
          <input
            type="text"
            placeholder="House / Landmark note"
            value={addressNote}
            onChange={(e) => setAddressNote(e.target.value)}
            aria-label="Address or landmark"
          />
          <button type="submit" className="btn-primary btn-lg" disabled={basket.length === 0}>
            Send Order to {settings.shopName} ({formatINR(basketTotal)})
          </button>
          {!loggedInCustomer && onRequestCustomerLogin && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                checkoutDialogRef.current?.close();
                onRequestCustomerLogin();
              }}
            >
              Have an account? Sign In with Phone + PIN
            </button>
          )}
        </form>
      </dialog>
    </div>
  );
}
