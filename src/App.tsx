import { useEffect, useMemo, useState } from 'react';
import {
  Receipt,
  BookOpen,
  Package,
  Store,
  Settings,
  Wifi,
  WifiOff,
  RefreshCw,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import { DEFAULT_STORE_STATE, loadStoreState, saveStoreState } from './storage';
import type { Bill, BillItem, CreditPayment, Customer, OnlineOrder, Product, ShopSettings, StoreState } from './types';
import { formatINR, getCustomerDueSummary } from './utils';
import { BillingView } from './components/BillingView';
import { UdhaarView } from './components/UdhaarView';
import { InventoryView } from './components/InventoryView';
import { StorefrontView } from './components/StorefrontView';
import { SalesHistoryView } from './components/SalesHistoryView';
import { SettingsDialog } from './components/SettingsDialog';

type TabKey = 'billing' | 'udhaar' | 'sales' | 'inventory' | 'storefront';

export function App() {
  const [state, setState] = useState<StoreState>(DEFAULT_STORE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('billing');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefillItems, setPrefillItems] = useState<BillItem[] | null>(null);
  const [billingKey, setBillingKey] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    loadStoreState().then((s) => {
      setState(s);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    saveStoreState(state);
  }, [state, loaded]);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const totalPendingUdhaar = useMemo(() => {
    return state.customers.reduce((sum, c) => {
      const { balance } = getCustomerDueSummary(c.id, state.bills, state.creditPayments);
      return sum + balance;
    }, 0);
  }, [state.customers, state.bills, state.creditPayments]);

  const unsyncedCount = useMemo(() => {
    const bCount = state.bills.filter((b) => !b.synced).length;
    const pCount = state.creditPayments.filter((p) => !p.synced).length;
    return bCount + pCount;
  }, [state.bills, state.creditPayments]);

  const pendingOrdersCount = useMemo(
    () => state.onlineOrders.filter((o) => o.status !== 'completed').length,
    [state.onlineOrders]
  );

  function handleSyncNow() {
    if (!isOnline) return;
    setState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => ({ ...b, synced: true })),
      creditPayments: prev.creditPayments.map((p) => ({ ...p, synced: true })),
    }));
  }

  function handleAddCustomer(cust: Omit<Customer, 'id' | 'createdAt'>): Customer {
    const created: Customer = {
      ...cust,
      id: `c-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      customers: [...prev.customers, created],
    }));
    return created;
  }

  function handleCompleteBill(
    billInput: Omit<Bill, 'id' | 'billNumber' | 'createdAt' | 'synced'>,
    newCustomerInput?: Omit<Customer, 'id' | 'createdAt'>
  ): Bill {
    let resolvedCustomerId = billInput.customerId;
    let resolvedCustomerName = billInput.customerName;
    let createdCustomer: Customer | null = null;

    if (newCustomerInput) {
      createdCustomer = {
        ...newCustomerInput,
        id: `c-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      resolvedCustomerId = createdCustomer.id;
      resolvedCustomerName = createdCustomer.name;
    }

    const savedBill: Bill = {
      ...billInput,
      customerId: resolvedCustomerId,
      customerName: resolvedCustomerName,
      id: `b-${Date.now()}`,
      billNumber: state.nextBillNumber,
      createdAt: new Date().toISOString(),
      synced: isOnline,
    };

    setState((prev) => {
      // Deduct sold quantities from inventory (including exact variant if applicable)
      const updatedProducts = prev.products.map((prod) => {
        const matchingLines = billInput.items.filter((i) => i.productId === prod.id);
        if (matchingLines.length === 0) return prod;

        if (prod.variants && prod.variants.length > 0) {
          const updatedVariants = prod.variants.map((v) => {
            const soldQty = matchingLines
              .filter((i) => i.variantId === v.id)
              .reduce((s, i) => s + i.qty, 0);
            if (soldQty === 0) return v;
            return {
              ...v,
              stock: Math.max(0, Math.round((v.stock - soldQty) * 100) / 100),
            };
          });
          return {
            ...prod,
            variants: updatedVariants,
            stock: updatedVariants.reduce((s, v) => s + v.stock, 0),
          };
        }

        const totalSold = matchingLines.reduce((s, i) => s + i.qty, 0);
        return {
          ...prod,
          stock: Math.max(0, Math.round((prod.stock - totalSold) * 100) / 100),
        };
      });

      return {
        ...prev,
        customers: createdCustomer ? [...prev.customers, createdCustomer] : prev.customers,
        products: updatedProducts,
        bills: [savedBill, ...prev.bills],
        nextBillNumber: prev.nextBillNumber + 1,
      };
    });

    return savedBill;
  }

  function handleRecordCreditPayment(
    paymentInput: Omit<CreditPayment, 'id' | 'createdAt' | 'synced'>
  ) {
    const payment: CreditPayment = {
      ...paymentInput,
      id: `cp-${Date.now()}`,
      createdAt: new Date().toISOString(),
      synced: isOnline,
    };
    setState((prev) => ({
      ...prev,
      creditPayments: [payment, ...prev.creditPayments],
    }));
  }

  function handleSaveProduct(prodInput: Omit<Product, 'id'>, existingId?: string) {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          products: prev.products.map((p) => (p.id === existingId ? { ...prodInput, id: existingId } : p)),
        };
      }
      return {
        ...prev,
        products: [{ ...prodInput, id: `p-${Date.now()}` }, ...prev.products],
      };
    });
  }

  function handleDeleteProduct(id: string) {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  }

  function handleSubmitOnlineOrder(
    orderInput: Omit<OnlineOrder, 'id' | 'status' | 'createdAt'>
  ) {
    const order: OnlineOrder = {
      ...orderInput,
      id: `o-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      onlineOrders: [order, ...prev.onlineOrders],
    }));
  }

  function handleUpdateOrderStatus(orderId: string, status: OnlineOrder['status']) {
    setState((prev) => ({
      ...prev,
      onlineOrders: prev.onlineOrders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
  }

  function handleSaveSettings(newSettings: ShopSettings) {
    setState((prev) => ({ ...prev, settings: newSettings }));
  }

  function handleAddQuickUdhaar(
    customerId: string,
    customerName: string,
    amount: number,
    itemNote: string
  ) {
    const bill: Bill = {
      id: `b-${Date.now()}`,
      billNumber: state.nextBillNumber,
      items: [{ productId: 'quick-udhaar', name: itemNote, unit: 'entry', price: amount, qty: 1 }],
      total: amount,
      paidAmount: 0,
      dueAmount: amount,
      paymentStatus: 'unpaid',
      paymentMethod: 'credit',
      customerId,
      customerName,
      createdAt: new Date().toISOString(),
      synced: isOnline,
    };
    setState((prev) => ({
      ...prev,
      bills: [bill, ...prev.bills],
      nextBillNumber: prev.nextBillNumber + 1,
    }));
  }

  function handleLoadOrderToBill(order: OnlineOrder) {
    setPrefillItems(order.items);
    setBillingKey((k) => k + 1);
    setActiveTab('billing');
    handleUpdateOrderStatus(order.id, 'completed');
  }

  function handleClearDemoData() {
    setState((prev) => ({
      ...prev,
      customers: [],
      bills: [],
      creditPayments: [],
      onlineOrders: [],
      nextBillNumber: 1,
    }));
  }

  const needsSetup = state.settings.upiId === 'shopkeeper@upi';

  return (
    <div className="app-shell">
      <header className="top-bar no-print">
        <div className="brand">
          <Store size={24} aria-hidden="true" />
          <div>
            <h1>{state.settings.shopName}</h1>
            <p className="muted">{state.settings.address}</p>
          </div>
        </div>

        <div className="top-bar-status">
          <span className={`sync-pill ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? <Wifi size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
            {isOnline ? 'Online' : 'Offline Mode (Saving Locally)'}
          </span>

          {unsyncedCount > 0 && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={!isOnline}
              onClick={handleSyncNow}
              title={isOnline ? 'Sync local bills to cloud' : 'Waiting for internet'}
            >
              <RefreshCw size={14} aria-hidden="true" /> Sync ({unsyncedCount})
            </button>
          )}

          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={15} aria-hidden="true" /> Settings &amp; UPI
          </button>
        </div>
      </header>

      {needsSetup && (
        <div className="warning-banner no-print" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <div className="setup-banner-row">
            <span>
              <strong>First-time setup:</strong> Set your real Shop Name &amp; UPI ID so bill QR
              codes pay directly to your bank.
            </span>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => setSettingsOpen(true)}
            >
              Setup Shop &amp; UPI
            </button>
          </div>
        </div>
      )}

      <nav className="main-nav no-print" aria-label="Main sections">
        <button
          type="button"
          className={`nav-tab ${activeTab === 'billing' ? 'active' : ''}`}
          onClick={() => setActiveTab('billing')}
        >
          <Receipt size={18} aria-hidden="true" /> Counter Billing &amp; QR
        </button>

        <button
          type="button"
          className={`nav-tab ${activeTab === 'udhaar' ? 'active' : ''}`}
          onClick={() => setActiveTab('udhaar')}
        >
          <BookOpen size={18} aria-hidden="true" /> Who Owes Me (Udhaar)
          {totalPendingUdhaar > 0 && (
            <span className="nav-badge danger">{formatINR(totalPendingUdhaar)}</span>
          )}
        </button>

        <button
          type="button"
          className={`nav-tab ${activeTab === 'sales' ? 'active' : ''}`}
          onClick={() => setActiveTab('sales')}
        >
          <BarChart3 size={18} aria-hidden="true" /> Today&apos;s Sales &amp; Bills
        </button>

        <button
          type="button"
          className={`nav-tab ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Package size={18} aria-hidden="true" /> Items &amp; Stock
        </button>

        <button
          type="button"
          className={`nav-tab ${activeTab === 'storefront' ? 'active' : ''}`}
          onClick={() => setActiveTab('storefront')}
        >
          <Store size={18} aria-hidden="true" /> Customer Website
          {pendingOrdersCount > 0 && <span className="nav-badge">{pendingOrdersCount}</span>}
        </button>
      </nav>

      <main className="main-content">
        {activeTab === 'billing' && (
          <BillingView
            key={billingKey}
            settings={state.settings}
            products={state.products}
            customers={state.customers}
            nextBillNumber={state.nextBillNumber}
            prefillItems={prefillItems}
            onClearPrefill={() => setPrefillItems(null)}
            onCompleteBill={handleCompleteBill}
          />
        )}

        {activeTab === 'udhaar' && (
          <UdhaarView
            settings={state.settings}
            customers={state.customers}
            bills={state.bills}
            creditPayments={state.creditPayments}
            onRecordPayment={handleRecordCreditPayment}
            onAddCustomer={handleAddCustomer}
            onAddQuickUdhaar={handleAddQuickUdhaar}
          />
        )}

        {activeTab === 'sales' && (
          <SalesHistoryView settings={state.settings} bills={state.bills} />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            products={state.products}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )}

        {activeTab === 'storefront' && (
          <StorefrontView
            settings={state.settings}
            products={state.products}
            orders={state.onlineOrders}
            onSubmitOrder={handleSubmitOnlineOrder}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onLoadOrderToBill={handleLoadOrderToBill}
          />
        )}
      </main>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        fullState={state}
        onSaveSettings={handleSaveSettings}
        onImportState={(imported) => setState(imported)}
        onClearDemoData={handleClearDemoData}
      />
    </div>
  );
}

export default App;
