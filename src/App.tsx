import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Lock,
  LogOut,
} from 'lucide-react';
import { DEFAULT_STORE_STATE, loadStoreState, saveStoreState } from './storage';
import type { Bill, BillItem, CreditPayment, Customer, OnlineOrder, Product, ShopSettings, StoreState } from './types';
import { formatINR, getCustomerDueSummary, useDialogLightDismiss } from './utils';
import { t } from './i18n';
import {
  isCloudConfigured,
  pullCustomersFromSupabase,
  pullOnlineOrdersFromSupabase,
  pullSnapshotFromSupabase,
  pushOnlineOrderToSupabase,
  pushSnapshotToSupabase,
  updateOnlineOrderStatusInSupabase,
  upsertCustomerInSupabase,
} from './sync';
import { AuthGate } from './components/AuthGate';
import { BillingView } from './components/BillingView';
import { UdhaarView } from './components/UdhaarView';
import { InventoryView } from './components/InventoryView';
import { StorefrontView } from './components/StorefrontView';
import { SalesHistoryView } from './components/SalesHistoryView';
import { SettingsDialog } from './components/SettingsDialog';

type TabKey = 'billing' | 'udhaar' | 'sales' | 'inventory' | 'storefront';
type AuthSession = { role: 'store' } | { role: 'customer'; customerId: string };
const SESSION_KEY = 'gramin_store_auth_session_v1';

export function App() {
  const [state, setState] = useState<StoreState>(DEFAULT_STORE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('billing');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefillItems, setPrefillItems] = useState<BillItem[] | null>(null);
  const [billingKey, setBillingKey] = useState(0);
  const [isCustomerMode] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'customer'
  );
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  });
  const [showAuthModal, setShowAuthModal] = useState<'store' | 'customer' | null>(null);
  const [syncing, setSyncing] = useState(false);
  const skipBroadcastRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  // PIN Lock modal
  const pinDialogRef = useRef<HTMLDialogElement | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  useDialogLightDismiss(pinDialogRef, () => {
    setPinInput('');
    setPinError('');
    setPendingAction(null);
  });
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    loadStoreState().then(async (localState) => {
      let nextState = localState;
      if (typeof navigator !== 'undefined' && navigator.onLine && isCloudConfigured(localState.settings)) {
        try {
          const [cloudSnapshot, cloudCustomers, cloudOrders] = await Promise.all([
            pullSnapshotFromSupabase(localState.settings),
            pullCustomersFromSupabase(localState.settings),
            pullOnlineOrdersFromSupabase(localState.settings),
          ]);
          if (cloudSnapshot && isCustomerMode) {
            nextState = {
              ...localState,
              settings: { ...cloudSnapshot.settings, ...localState.settings },
              products: cloudSnapshot.products,
              bills: cloudSnapshot.bills,
              creditPayments: cloudSnapshot.creditPayments,
            };
          }
          if (cloudCustomers.length > 0) {
            const seenCust = new Set(nextState.customers.map((c) => c.id));
            nextState = {
              ...nextState,
              customers: [...nextState.customers, ...cloudCustomers.filter((c) => !seenCust.has(c.id))],
            };
          }
          if (cloudOrders.length > 0) {
            const cloudMap = new Map(cloudOrders.map((o) => [o.id, o]));
            const merged = nextState.onlineOrders.map((o) => cloudMap.get(o.id) ?? o);
            const seenOrders = new Set(merged.map((o) => o.id));
            nextState = {
              ...nextState,
              onlineOrders: [...cloudOrders.filter((o) => !seenOrders.has(o.id)), ...merged],
            };
          }
        } catch {
          // Offline or cloud unreachable: continue with local IndexedDB state
        }
      }
      setState(nextState);
      setLoaded(true);
    });
  }, [isCustomerMode]);

  useEffect(() => {
    if (!loaded) return;
    if (skipBroadcastRef.current) {
      skipBroadcastRef.current = false;
      return;
    }
    saveStoreState(state).then(() => {
      channelRef.current?.postMessage('updated');
    });
  }, [state, loaded]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('gramin-store-sync');
    channelRef.current = ch;
    ch.onmessage = () => {
      loadStoreState().then((fresh) => {
        skipBroadcastRef.current = true;
        setState(fresh);
      });
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    try {
      if (authSession) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(authSession));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [authSession]);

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

  const handleSyncNow = useCallback(async () => {
    if (!isOnline || syncing) return;
    setSyncing(true);
    try {
      if (isCloudConfigured(state.settings)) {
        if (!isCustomerMode) {
          await pushSnapshotToSupabase(state);
        }
        const [cloudOrders, cloudCustomers] = await Promise.all([
          pullOnlineOrdersFromSupabase(state.settings),
          pullCustomersFromSupabase(state.settings),
        ]);
        setState((prev) => {
          const orderMap = new Map(cloudOrders.map((o) => [o.id, o]));
          const updatedExistingOrders = prev.onlineOrders.map((o) => orderMap.get(o.id) ?? o);
          const existingOrderIds = new Set(updatedExistingOrders.map((o) => o.id));
          const mergedOrders = [
            ...cloudOrders.filter((o) => !existingOrderIds.has(o.id)),
            ...updatedExistingOrders,
          ];

          const existingCustIds = new Set(prev.customers.map((c) => c.id));
          const mergedCustomers = [
            ...prev.customers,
            ...cloudCustomers.filter((c) => !existingCustIds.has(c.id)),
          ];

          return {
            ...prev,
            customers: mergedCustomers,
            onlineOrders: mergedOrders,
            bills: prev.bills.map((b) => ({ ...b, synced: true })),
            creditPayments: prev.creditPayments.map((p) => ({ ...p, synced: true })),
          };
        });
      } else {
        setState((prev) => ({
          ...prev,
          bills: prev.bills.map((b) => ({ ...b, synced: true })),
          creditPayments: prev.creditPayments.map((p) => ({ ...p, synced: true })),
        }));
      }
    } catch {
      // Keep unsynced flags if cloud request fails
    } finally {
      setSyncing(false);
    }
  }, [isOnline, syncing, state, isCustomerMode]);

  useEffect(() => {
    if (!isOnline || !isCloudConfigured(state.settings)) return;
    const timer = window.setInterval(() => {
      handleSyncNow();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [isOnline, state.settings, handleSyncNow]);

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
    if (isOnline && isCloudConfigured(state.settings)) {
      upsertCustomerInSupabase(state.settings, created).catch(() => {});
    }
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
    if (isOnline && isCloudConfigured(state.settings)) {
      pushOnlineOrderToSupabase(state.settings, order).catch(() => {});
    }
  }

  function handleUpdateOrderStatus(orderId: string, status: OnlineOrder['status']) {
    setState((prev) => ({
      ...prev,
      onlineOrders: prev.onlineOrders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
    if (isOnline && isCloudConfigured(state.settings)) {
      updateOnlineOrderStatusInSupabase(state.settings, orderId, status).catch(() => {});
    }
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

  function handleVoidBill(billId: string) {
    const runVoid = () => {
      setState((prev) => {
        const target = prev.bills.find((b) => b.id === billId);
        if (!target || target.voided) return prev;
        const restoredProducts = prev.products.map((prod) => {
          const lines = target.items.filter((i) => i.productId === prod.id);
          if (lines.length === 0) return prod;
          if (prod.variants && prod.variants.length > 0) {
            const updatedVariants = prod.variants.map((v) => {
              const qty = lines.filter((i) => i.variantId === v.id).reduce((s, i) => s + i.qty, 0);
              return qty > 0 ? { ...v, stock: Math.round((v.stock + qty) * 100) / 100 } : v;
            });
            return {
              ...prod,
              variants: updatedVariants,
              stock: updatedVariants.reduce((s, v) => s + v.stock, 0),
            };
          }
          const qty = lines.reduce((s, i) => s + i.qty, 0);
          return { ...prod, stock: Math.round((prod.stock + qty) * 100) / 100 };
        });

        return {
          ...prev,
          products: restoredProducts,
          bills: prev.bills.map((b) => (b.id === billId ? { ...b, voided: true } : b)),
        };
      });
    };
    requirePin(runVoid);
  }

  function requirePin(action: () => void) {
    const pin = state.settings.counterPin?.trim();
    if (!pin) {
      action();
      return;
    }
    setPendingAction(() => action);
    setPinInput('');
    setPinError('');
    pinDialogRef.current?.showModal();
  }

  function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pinInput.trim() === (state.settings.counterPin?.trim() ?? '')) {
      const fn = pendingAction;
      pinDialogRef.current?.close();
      setPendingAction(null);
      fn?.();
    } else {
      setPinError('Incorrect 4-digit PIN.');
    }
  }

  const needsSetup = state.settings.upiId === 'shopkeeper@upi';
  const loggedInCustomer = useMemo(() => {
    if (authSession?.role !== 'customer') return null;
    return state.customers.find((c) => c.id === authSession.customerId) ?? null;
  }, [authSession, state.customers]);

  const loggedInCustomerDue = useMemo(() => {
    if (!loggedInCustomer) return 0;
    return getCustomerDueSummary(loggedInCustomer.id, state.bills, state.creditPayments).balance;
  }, [loggedInCustomer, state.bills, state.creditPayments]);

  const effectiveCustomerMode = isCustomerMode || authSession?.role === 'customer' || !authSession;

  if (showAuthModal || (authSession?.role === 'customer' && !loggedInCustomer)) {
    return (
      <AuthGate
        settings={state.settings}
        customers={state.customers}
        initialPortal={showAuthModal ?? (isCustomerMode ? 'customer' : 'store')}
        onBackToBrowse={showAuthModal ? () => setShowAuthModal(null) : undefined}
        onLoginStore={() => {
          setAuthSession({ role: 'store' });
          setShowAuthModal(null);
        }}
        onLoginCustomer={(c) => {
          setAuthSession({ role: 'customer', customerId: c.id });
          setShowAuthModal(null);
        }}
        onRegisterCustomer={handleAddCustomer}
      />
    );
  }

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
            {isOnline ? t(state.settings.language, 'online') : t(state.settings.language, 'offline')}
          </span>

          <button
            type="button"
            className="btn-secondary btn-sm lang-toggle"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  language: prev.settings.language === 'hi' ? 'en' : 'hi',
                },
              }))
            }
          >
            {state.settings.language === 'hi' ? 'EN' : 'हिन्दी'}
          </button>

          {!effectiveCustomerMode && unsyncedCount > 0 && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={!isOnline || syncing}
              onClick={handleSyncNow}
              title={isOnline ? 'Sync local bills to cloud' : 'Waiting for internet'}
            >
              <RefreshCw size={14} aria-hidden="true" /> {syncing ? 'Syncing...' : `Sync (${unsyncedCount})`}
            </button>
          )}

          {!effectiveCustomerMode && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => requirePin(() => setSettingsOpen(true))}
            >
              <Settings size={15} aria-hidden="true" /> {t(state.settings.language, 'settingsBtn')}
            </button>
          )}

          {authSession ? (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setAuthSession(null)}
            >
              <LogOut size={14} aria-hidden="true" /> Logout
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => setShowAuthModal('store')}
            >
              Store Login
            </button>
          )}
        </div>
      </header>

      {!effectiveCustomerMode && needsSetup && (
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

      {!effectiveCustomerMode && (
        <nav className="main-nav no-print" aria-label="Main sections">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'billing' ? 'active' : ''}`}
            onClick={() => setActiveTab('billing')}
          >
            <Receipt size={18} aria-hidden="true" /> {t(state.settings.language, 'billingTab')}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'udhaar' ? 'active' : ''}`}
            onClick={() => setActiveTab('udhaar')}
          >
            <BookOpen size={18} aria-hidden="true" /> {t(state.settings.language, 'udhaarTab')}
            {totalPendingUdhaar > 0 && (
              <span className="nav-badge danger">{formatINR(totalPendingUdhaar)}</span>
            )}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'sales' ? 'active' : ''}`}
            onClick={() => setActiveTab('sales')}
          >
            <BarChart3 size={18} aria-hidden="true" /> {t(state.settings.language, 'salesTab')}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveTab('inventory')}
          >
            <Package size={18} aria-hidden="true" /> {t(state.settings.language, 'inventoryTab')}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'storefront' ? 'active' : ''}`}
            onClick={() => setActiveTab('storefront')}
          >
            <Store size={18} aria-hidden="true" /> {t(state.settings.language, 'storefrontTab')}
            {pendingOrdersCount > 0 && <span className="nav-badge">{pendingOrdersCount}</span>}
          </button>
        </nav>
      )}

      <main className="main-content">
        {effectiveCustomerMode ? (
          <StorefrontView
            settings={state.settings}
            products={state.products}
            orders={state.onlineOrders}
            customerOnly
            loggedInCustomer={loggedInCustomer}
            customerDueBalance={loggedInCustomerDue}
            onLogoutCustomer={() => setAuthSession(null)}
            onRequestCustomerLogin={() => setShowAuthModal('customer')}
            onRequestStoreLogin={() => setShowAuthModal('store')}
            onSubmitOrder={handleSubmitOnlineOrder}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onLoadOrderToBill={handleLoadOrderToBill}
          />
        ) : (
          <>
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
          <SalesHistoryView
            settings={state.settings}
            bills={state.bills}
            customers={state.customers}
            onVoidBill={handleVoidBill}
          />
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
          </>
        )}
      </main>

      <dialog
        ref={pinDialogRef}
        closedby="any"
        aria-labelledby="pin-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="pin-dialog-title">
            <Lock size={18} aria-hidden="true" /> Enter Counter PIN
          </h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => pinDialogRef.current?.close()}
          >
            Cancel
          </button>
        </div>
        <form className="modal-form" onSubmit={handlePinSubmit}>
          <label>
            4-Digit PIN
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              required
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
          </label>
          {pinError && <p className="error-msg">{pinError}</p>}
          <button type="submit" className="btn-primary">
            Unlock
          </button>
        </form>
      </dialog>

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
