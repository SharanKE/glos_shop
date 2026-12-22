import { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Plus,
  Minus,
  Trash2,
  QrCode,
  Banknote,
  BookOpen,
  Split,
  UserPlus,
  Printer,
  CheckCircle2,
  Search,
} from 'lucide-react';
import type {
  Bill,
  BillItem,
  Customer,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductVariant,
  ShopSettings,
} from '../types';
import { buildUpiUrl, formatINR, getCartLineKey, getProductPriceSummary, getProductTotalStock, hasLowStock, useDialogLightDismiss } from '../utils';
import { getProductPhoto } from '../itemPhotos';
import { t } from '../i18n';

interface BillingViewProps {
  settings: ShopSettings;
  products: Product[];
  customers: Customer[];
  nextBillNumber: number;
  prefillItems?: BillItem[] | null;
  onClearPrefill?: () => void;
  onCompleteBill: (
    bill: Omit<Bill, 'id' | 'billNumber' | 'createdAt' | 'synced'>,
    newCustomer?: Omit<Customer, 'id' | 'createdAt'>
  ) => Bill;
}

type CheckoutMode = 'cash' | 'upi' | 'credit' | 'partial';

export function BillingView({
  settings,
  products,
  customers,
  nextBillNumber,
  prefillItems,
  onClearPrefill,
  onCompleteBill,
}: BillingViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState<BillItem[]>(() => prefillItems ?? []);

  // Custom loose item inputs
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  // Payment state
  const [mode, setMode] = useState<CheckoutMode>('cash');
  const [partialPaidInput, setPartialPaidInput] = useState('');
  const [partialMethod, setPartialMethod] = useState<'cash' | 'upi'>('cash');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id ?? '');
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustNote, setNewCustNote] = useState('');

  const [lastSavedBill, setLastSavedBill] = useState<Bill | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const qrDialogRef = useRef<HTMLDialogElement | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);

  const variantDialogRef = useRef<HTMLDialogElement | null>(null);
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);

  useDialogLightDismiss(qrDialogRef, () => setQrDialogOpen(false));
  useDialogLightDismiss(variantDialogRef, () => setPickerProduct(null));

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesParent =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      const matchesVariant =
        p.variants?.some(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            (v.barcode && v.barcode.toLowerCase().includes(q))
        ) ?? false;
      return matchesCat && (matchesParent || matchesVariant);
    });
  }, [products, searchQuery, selectedCategory]);

  const total = useMemo(
    () => Math.round(cart.reduce((sum, item) => sum + item.price * item.qty, 0) * 100) / 100,
    [cart]
  );

  const partialPaid = useMemo(() => {
    const num = Number(partialPaidInput);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.min(total, Math.round(num * 100) / 100);
  }, [partialPaidInput, total]);

  const qrAmount = mode === 'upi' ? total : mode === 'partial' && partialMethod === 'upi' ? partialPaid : 0;
  const upiUrl = buildUpiUrl(
    settings.upiId,
    settings.shopName,
    qrAmount,
    `Bill #${nextBillNumber}`
  );

  function addLineToCart(item: Omit<BillItem, 'qty'>) {
    setErrorMsg('');
    setLastSavedBill(null);
    const key = getCartLineKey(item.productId, item.variantId);
    setCart((prev) => {
      const existing = prev.find((i) => getCartLineKey(i.productId, i.variantId) === key);
      if (existing) {
        return prev.map((i) =>
          getCartLineKey(i.productId, i.variantId) === key ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { ...item, qty: 1 }];
    });
  }

  function handleProductClick(product: Product) {
    if (product.variants && product.variants.length > 0) {
      setPickerProduct(product);
      variantDialogRef.current?.showModal();
      return;
    }
    addLineToCart({
      productId: product.id,
      name: product.name,
      unit: product.unit,
      price: product.price,
    });
  }

  function pickVariant(product: Product, variant: ProductVariant) {
    addLineToCart({
      productId: product.id,
      variantId: variant.id,
      name: variant.name,
      unit: variant.unit,
      price: variant.price,
    });
    variantDialogRef.current?.close();
    setPickerProduct(null);
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      for (const p of products) {
        if (p.barcode && p.barcode.toLowerCase() === q && (!p.variants || p.variants.length === 0)) {
          e.preventDefault();
          handleProductClick(p);
          setSearchQuery('');
          return;
        }
        const matchedVar = p.variants?.find((v) => v.barcode && v.barcode.toLowerCase() === q);
        if (matchedVar) {
          e.preventDefault();
          pickVariant(p, matchedVar);
          setSearchQuery('');
          return;
        }
      }
    }
  }

  function addCustomItem(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(customPrice);
    if (!customName.trim() || !Number.isFinite(price) || price <= 0) return;
    setErrorMsg('');
    setLastSavedBill(null);
    setCart((prev) => [
      ...prev,
      {
        productId: `custom-${Date.now()}`,
        name: customName.trim(),
        unit: 'piece',
        price,
        qty: 1,
      },
    ]);
    setCustomName('');
    setCustomPrice('');
  }

  function updateQty(lineKey: string, deltaOrValue: number, isAbsolute = false) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (getCartLineKey(item.productId, item.variantId) !== lineKey) return item;
          const nextQty = isAbsolute ? deltaOrValue : Math.round((item.qty + deltaOrValue) * 1000) / 1000;
          return { ...item, qty: nextQty };
        })
        .filter((item) => item.qty > 0)
    );
  }

  function setQtyByRupees(lineKey: string, pricePerUnit: number, rupees: number) {
    if (!Number.isFinite(rupees) || rupees <= 0 || pricePerUnit <= 0) return;
    const exactQty = Math.round((rupees / pricePerUnit) * 1000) / 1000;
    updateQty(lineKey, exactQty, true);
  }

  function openQrModal() {
    setQrDialogOpen(true);
    qrDialogRef.current?.showModal();
  }

  function closeQrModal() {
    qrDialogRef.current?.close();
    setQrDialogOpen(false);
  }

  function handleSaveBill() {
    setErrorMsg('');
    if (cart.length === 0) {
      setErrorMsg('Please add at least one item to the bill.');
      return;
    }

    const needsCustomer = mode === 'credit' || mode === 'partial';
    let newCustPayload: Omit<Customer, 'id' | 'createdAt'> | undefined;
    let resolvedCustId = selectedCustomerId;
    let resolvedCustName = customers.find((c) => c.id === selectedCustomerId)?.name;

    if (needsCustomer) {
      if (addingCustomer) {
        if (!newCustName.trim() || !newCustPhone.trim()) {
          setErrorMsg('Please enter customer name and phone number for credit (udhaar).');
          return;
        }
        newCustPayload = {
          name: newCustName.trim(),
          phone: newCustPhone.trim(),
          note: newCustNote.trim(),
        };
        resolvedCustName = newCustName.trim();
        resolvedCustId = '';
      } else if (!resolvedCustId) {
        setErrorMsg('Please select or add a customer for credit (udhaar).');
        return;
      }
    }

    let paidAmount = total;
    let dueAmount = 0;
    let paymentStatus: PaymentStatus = 'paid';
    let paymentMethod: PaymentMethod = 'cash';

    if (mode === 'upi') {
      paymentMethod = 'upi';
    } else if (mode === 'credit') {
      paidAmount = 0;
      dueAmount = total;
      paymentStatus = 'unpaid';
      paymentMethod = 'credit';
    } else if (mode === 'partial') {
      paidAmount = partialPaid;
      dueAmount = Math.round((total - partialPaid) * 100) / 100;
      paymentStatus = dueAmount <= 0 ? 'paid' : paidAmount <= 0 ? 'unpaid' : 'partial';
      paymentMethod = dueAmount <= 0 ? partialMethod : 'mixed';
    }

    const saved = onCompleteBill(
      {
        items: cart,
        total,
        paidAmount,
        dueAmount,
        paymentStatus,
        paymentMethod,
        customerId: needsCustomer ? resolvedCustId : undefined,
        customerName: needsCustomer ? resolvedCustName : undefined,
      },
      newCustPayload
    );

    setLastSavedBill(saved);
    setCart([]);
    onClearPrefill?.();
    setPartialPaidInput('');
    setAddingCustomer(false);
    setNewCustName('');
    setNewCustPhone('');
    setNewCustNote('');
    if (saved.customerId) {
      setSelectedCustomerId(saved.customerId);
    }
  }

  return (
    <div className="billing-grid">
      {/* Left: Product Catalog */}
      <section className="panel" aria-label="Store Items">
        <div className="panel-header">
          <h2>{t(settings.language, 'itemsQuickAdd')}</h2>
          <span className="badge">{products.length} items</span>
        </div>

        <search className="search-bar">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search item name or scan barcode..."
            aria-label="Search item name or scan barcode"
          />
        </search>

        <div className="pill-row" role="tablist" aria-label="Item categories">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="product-grid">
          {filteredProducts.map((product) => {
            const isLow = hasLowStock(product);
            const totalStock = getProductTotalStock(product);
            const variantCount = product.variants?.length ?? 0;
            return (
              <button
                key={product.id}
                type="button"
                className="product-card"
                onClick={() => handleProductClick(product)}
              >
                <img
                  src={getProductPhoto(product)}
                  alt={product.name}
                  width={120}
                  height={90}
                  className="product-photo"
                />
                <div className="product-name">
                  {product.name}
                  {variantCount > 0 && (
                    <span className="variant-pill">{variantCount} brands/packs</span>
                  )}
                </div>
                <div className="product-meta">
                  <span className="product-price">{getProductPriceSummary(product)}</span>
                  <span className={`stock-tag ${isLow ? 'low' : ''}`}>
                    {totalStock} {product.unit} left
                  </span>
                </div>
              </button>
            );
          })}
          {filteredProducts.length === 0 && (
            <p className="empty-hint">No matching items. Use Quick Custom Item below.</p>
          )}
        </div>

        <form className="custom-item-form" onSubmit={addCustomItem}>
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Custom / loose item (e.g. Loose Gur)"
            aria-label="Custom item name"
          />
          <input
            type="number"
            min="1"
            step="0.5"
            value={customPrice}
            onChange={(e) => setCustomPrice(e.target.value)}
            placeholder="₹ Price"
            aria-label="Custom item price"
          />
          <button type="submit" className="btn-secondary">
            <Plus size={16} aria-hidden="true" /> Add
          </button>
        </form>
      </section>

      {/* Right: Current Bill & Payment */}
      <section className="panel bill-panel" aria-label="Current Bill">
        <div className="panel-header">
          <h2>Bill #{nextBillNumber}</h2>
          {cart.length > 0 && (
            <button
              type="button"
              className="btn-text-danger"
              onClick={() => setCart([])}
            >
              Clear Bill
            </button>
          )}
        </div>

        {lastSavedBill && (
          <div className="success-banner" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <div>
              <strong>Bill #{lastSavedBill.billNumber} saved!</strong>{' '}
              {lastSavedBill.dueAmount > 0
                ? `${formatINR(lastSavedBill.dueAmount)} added to ${lastSavedBill.customerName}'s Udhaar book.`
                : `Paid ${formatINR(lastSavedBill.paidAmount)} (${lastSavedBill.paymentMethod.toUpperCase()}).`}
            </div>
          </div>
        )}

        <div className="cart-list">
          {cart.length === 0 ? (
            <div className="empty-cart">
              <p>Click items on the left to start billing.</p>
            </div>
          ) : (
            cart.map((item) => {
              const lineKey = getCartLineKey(item.productId, item.variantId);
              const isWeightOrVol = item.unit === 'kg' || item.unit === 'L';
              return (
                <div key={lineKey} className="cart-row-wrap">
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
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQty(lineKey, -1)}
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <input
                        type="number"
                        min="0.05"
                        step="0.25"
                        value={item.qty}
                        aria-label={`Quantity of ${item.name}`}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val > 0) {
                            updateQty(lineKey, val, true);
                          }
                        }}
                      />
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateQty(lineKey, 1)}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="cart-line-total">{formatINR(item.price * item.qty)}</div>
                    <button
                      type="button"
                      className="icon-btn-danger"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => updateQty(lineKey, 0, true)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                  {isWeightOrVol && (
                    <div className="quick-weight-row">
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => updateQty(lineKey, 0.25, true)}
                      >
                        {item.unit === 'kg' ? '250g' : '250ml'}
                      </button>
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => updateQty(lineKey, 0.5, true)}
                      >
                        {item.unit === 'kg' ? '500g' : '500ml'}
                      </button>
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => updateQty(lineKey, 1, true)}
                      >
                        {item.unit === 'kg' ? '1kg' : '1L'}
                      </button>
                      <span className="chip-sep">|</span>
                      {[10, 20, 50].map((rs) => (
                        <button
                          key={rs}
                          type="button"
                          className="chip-btn"
                          onClick={() => setQtyByRupees(lineKey, item.price, rs)}
                        >
                          ₹{rs}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="bill-total-box">
          <span>{t(settings.language, 'grandTotal')}</span>
          <strong>{formatINR(total)}</strong>
        </div>

        {/* Payment Mode */}
        <div className="payment-modes" role="group" aria-label="Payment mode">
          <button
            type="button"
            className={`mode-btn ${mode === 'cash' ? 'active' : ''}`}
            onClick={() => setMode('cash')}
          >
            <Banknote size={16} aria-hidden="true" /> {t(settings.language, 'paidCash')}
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === 'upi' ? 'active' : ''}`}
            onClick={() => setMode('upi')}
          >
            <QrCode size={16} aria-hidden="true" /> {t(settings.language, 'upiQr')}
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === 'credit' ? 'active' : ''}`}
            onClick={() => setMode('credit')}
          >
            <BookOpen size={16} aria-hidden="true" /> {t(settings.language, 'udhaarCredit')}
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === 'partial' ? 'active' : ''}`}
            onClick={() => setMode('partial')}
          >
            <Split size={16} aria-hidden="true" /> {t(settings.language, 'partlyPaid')}
          </button>
        </div>

        {/* Dynamic UPI QR Preview */}
        {qrAmount > 0 && (
          <div className="upi-qr-box">
            <QRCodeSVG value={upiUrl} size={136} includeMargin />
            <div className="upi-qr-details">
              <div className="upi-badge">Scan &amp; Pay Exact Amount</div>
              <strong>{formatINR(qrAmount)}</strong>
              <span className="muted">{settings.upiId}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={openQrModal}>
                <QrCode size={15} aria-hidden="true" /> Show Big QR &amp; Bill
              </button>
            </div>
          </div>
        )}

        {/* Partial Paid Amount Input */}
        {mode === 'partial' && (
          <div className="partial-box">
            <label htmlFor="partial-paid-input">
              Amount Paid Now (Remaining {formatINR(Math.max(0, total - partialPaid))} goes to Udhaar):
            </label>
            <div className="partial-row">
              <input
                id="partial-paid-input"
                type="number"
                min="0"
                max={total}
                step="1"
                value={partialPaidInput}
                onChange={(e) => setPartialPaidInput(e.target.value)}
                placeholder="e.g. 200"
              />
              <select
                aria-label="Partial payment method"
                value={partialMethod}
                onChange={(e) => setPartialMethod(e.target.value as 'cash' | 'upi')}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI QR</option>
              </select>
            </div>
          </div>
        )}

        {/* Customer Selector for Credit / Partial */}
        {(mode === 'credit' || mode === 'partial') && (
          <div className="customer-select-box">
            <div className="customer-select-header">
              <label htmlFor="udhaar-customer">Select Customer for Udhaar:</label>
              <button
                type="button"
                className="btn-link"
                onClick={() => setAddingCustomer((v) => !v)}
              >
                <UserPlus size={14} aria-hidden="true" />{' '}
                {addingCustomer ? 'Choose Existing' : '+ New Customer'}
              </button>
            </div>

            {!addingCustomer ? (
              <select
                id="udhaar-customer"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
              >
                <option value="">-- Choose customer --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) {c.note ? `- ${c.note}` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="new-customer-fields">
                <input
                  type="text"
                  placeholder="Customer Full Name *"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  aria-label="New customer name"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="WhatsApp / Mobile Number *"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  aria-label="New customer phone"
                />
                <input
                  type="text"
                  placeholder="Village / Landmark note (optional)"
                  value={newCustNote}
                  onChange={(e) => setNewCustNote(e.target.value)}
                  aria-label="New customer village or landmark note"
                />
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <p className="error-msg" role="alert">
            {errorMsg}
          </p>
        )}

        <div className="bill-actions">
          <button
            type="button"
            className="btn-primary btn-lg"
            onClick={handleSaveBill}
            disabled={cart.length === 0}
          >
            {mode === 'credit'
              ? `Save to Udhaar Book (${formatINR(total)})`
              : mode === 'partial'
              ? `Save Bill (${formatINR(partialPaid)} Paid, ${formatINR(Math.max(0, total - partialPaid))} Due)`
              : `Complete & Save Bill (${formatINR(total)})`}
          </button>
        </div>
      </section>

      {/* Big QR & Printable Bill Modal */}
      <dialog
        ref={qrDialogRef}
        closedby="any"
        aria-labelledby="qr-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="qr-dialog-title">{settings.shopName} — Bill &amp; UPI QR</h1>
          <button type="button" className="btn-secondary btn-sm" onClick={closeQrModal}>
            Close
          </button>
        </div>
        {qrDialogOpen && (
          <div className="qr-modal-body">
            <div className="qr-modal-code">
              <QRCodeSVG value={upiUrl} size={220} includeMargin />
              <p className="qr-amount-big">{formatINR(qrAmount || total)}</p>
              <p className="muted">UPI ID: {settings.upiId}</p>
              <p className="muted">Scan with PhonePe, GPay, Paytm, or BHIM</p>
            </div>
            <div className="qr-modal-items">
              <h2>Bill #{nextBillNumber} Summary</h2>
              <ul>
                {cart.map((item) => (
                  <li key={getCartLineKey(item.productId, item.variantId)}>
                    <span>
                      {item.name} × {item.qty} {item.unit}
                    </span>
                    <strong>{formatINR(item.price * item.qty)}</strong>
                  </li>
                ))}
              </ul>
              <div className="qr-modal-total">
                <span>Total</span>
                <strong>{formatINR(total)}</strong>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => window.print()}
              >
                <Printer size={16} aria-hidden="true" /> Print Bill
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Brand / Pack Size Picker Modal */}
      <dialog
        ref={variantDialogRef}
        closedby="any"
        aria-labelledby="variant-picker-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="variant-picker-title">
            {pickerProduct ? `Choose ${pickerProduct.name} Brand / Pack` : 'Choose Option'}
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
            {pickerProduct.variants?.map((variant) => (
              <button
                key={variant.id}
                type="button"
                className="variant-choice-btn"
                onClick={() => pickVariant(pickerProduct, variant)}
              >
                <div>
                  <strong>{variant.name}</strong>
                  <div className="muted">
                    {variant.stock} {variant.unit} left
                  </div>
                </div>
                <span className="variant-choice-price">
                  {formatINR(variant.price)} / {variant.unit}
                </span>
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
}
