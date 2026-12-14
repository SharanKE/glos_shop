import { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  MessageCircle,
  IndianRupee,
  History,
  UserPlus,
  Search,
  AlertCircle,
  CheckCircle2,
  PlusCircle,
} from 'lucide-react';
import type { Bill, CreditPayment, Customer, ShopSettings } from '../types';
import {
  buildUpiUrl,
  buildWhatsAppReminderUrl,
  formatDateShort,
  formatINR,
  getCustomerDueSummary,
  useDialogLightDismiss,
} from '../utils';

interface UdhaarViewProps {
  settings: ShopSettings;
  customers: Customer[];
  bills: Bill[];
  creditPayments: CreditPayment[];
  onRecordPayment: (payment: Omit<CreditPayment, 'id' | 'createdAt' | 'synced'>) => void;
  onAddCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => Customer;
  onAddQuickUdhaar: (customerId: string, customerName: string, amount: number, itemNote: string) => void;
}

export function UdhaarView({
  settings,
  customers,
  bills,
  creditPayments,
  onRecordPayment,
  onAddCustomer,
  onAddQuickUdhaar,
}: UdhaarViewProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'highest' | 'oldest' | 'name'>('highest');
  const [showZeroBalance, setShowZeroBalance] = useState(false);

  // Payment dialog state
  const payDialogRef = useRef<HTMLDialogElement | null>(null);
  const [payTarget, setPayTarget] = useState<{ customer: Customer; balance: number } | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi'>('cash');
  const [payNote, setPayNote] = useState('');

  // History dialog state
  const historyDialogRef = useRef<HTMLDialogElement | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);

  // Add customer dialog state
  const addDialogRef = useRef<HTMLDialogElement | null>(null);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNote, setNewNote] = useState('');

  // Quick Udhaar dialog state
  const quickUdhaarRef = useRef<HTMLDialogElement | null>(null);
  const [quickCustId, setQuickCustId] = useState(customers[0]?.id ?? '');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickItemNote, setQuickItemNote] = useState('');

  useDialogLightDismiss(payDialogRef, () => setPayTarget(null));
  useDialogLightDismiss(historyDialogRef, () => setHistoryCustomer(null));
  useDialogLightDismiss(addDialogRef, () => {});
  useDialogLightDismiss(quickUdhaarRef, () => {});

  const customerRows = useMemo(() => {
    return customers.map((customer) => ({
      customer,
      ...getCustomerDueSummary(customer.id, bills, creditPayments),
    }));
  }, [customers, bills, creditPayments]);

  const totalPending = useMemo(
    () => Math.round(customerRows.reduce((sum, r) => sum + r.balance, 0) * 100) / 100,
    [customerRows]
  );

  const pendingCount = useMemo(
    () => customerRows.filter((r) => r.balance > 0).length,
    [customerRows]
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customerRows
      .filter((r) => {
        if (!showZeroBalance && r.balance <= 0) return false;
        if (!q) return true;
        return (
          r.customer.name.toLowerCase().includes(q) ||
          r.customer.phone.includes(q) ||
          r.customer.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'highest') return b.balance - a.balance;
        if (sortBy === 'oldest') {
          const da = a.oldestUnpaidDate ? new Date(a.oldestUnpaidDate).getTime() : Infinity;
          const db = b.oldestUnpaidDate ? new Date(b.oldestUnpaidDate).getTime() : Infinity;
          return da - db;
        }
        return a.customer.name.localeCompare(b.customer.name);
      });
  }, [customerRows, query, showZeroBalance, sortBy]);

  function openPayModal(customer: Customer, balance: number) {
    setPayTarget({ customer, balance });
    setPayAmount(String(balance));
    setPayMethod('cash');
    setPayNote('');
    payDialogRef.current?.showModal();
  }

  function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onRecordPayment({
      customerId: payTarget.customer.id,
      amount: Math.min(payTarget.balance, Math.round(amt * 100) / 100),
      method: payMethod,
      note: payNote.trim() || undefined,
    });
    payDialogRef.current?.close();
    setPayTarget(null);
  }

  function openHistoryModal(customer: Customer) {
    setHistoryCustomer(customer);
    historyDialogRef.current?.showModal();
  }

  function handleAddCustomerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    onAddCustomer({
      name: newName.trim(),
      phone: newPhone.trim(),
      note: newNote.trim(),
    });
    setNewName('');
    setNewPhone('');
    setNewNote('');
    addDialogRef.current?.close();
  }

  function handleQuickUdhaarSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(quickAmount);
    const cust = customers.find((c) => c.id === quickCustId);
    if (!cust || !Number.isFinite(amt) || amt <= 0) return;
    onAddQuickUdhaar(cust.id, cust.name, amt, quickItemNote.trim() || 'Quick Udhaar Item');
    setQuickAmount('');
    setQuickItemNote('');
    quickUdhaarRef.current?.close();
  }

  const historyBills = useMemo(() => {
    if (!historyCustomer) return [];
    return bills
      .filter((b) => b.customerId === historyCustomer.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [bills, historyCustomer]);

  const historyPayments = useMemo(() => {
    if (!historyCustomer) return [];
    return creditPayments
      .filter((p) => p.customerId === historyCustomer.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [creditPayments, historyCustomer]);

  return (
    <div className="udhaar-page">
      {/* Summary Strip */}
      <div className="summary-cards">
        <div className="stat-card highlight">
          <span className="stat-label">Total Pending Udhaar (Who Owes Me)</span>
          <strong className="stat-value">{formatINR(totalPending)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Customers with Dues</span>
          <strong className="stat-value">{pendingCount}</strong>
        </div>
        <div className="stat-card action-card">
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setQuickCustId(customers[0]?.id ?? '');
              quickUdhaarRef.current?.showModal();
            }}
          >
            <PlusCircle size={18} aria-hidden="true" /> Quick Udhaar Entry
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => addDialogRef.current?.showModal()}
          >
            <UserPlus size={18} aria-hidden="true" /> Add Customer
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="panel">
        <div className="udhaar-toolbar">
          <search className="search-bar">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer name, phone, or village note..."
              aria-label="Search customer dues"
            />
          </search>

          <div className="toolbar-controls">
            <label className="inline-label">
              Sort:
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'highest' | 'oldest' | 'name')}
              >
                <option value="highest">Highest Due First</option>
                <option value="oldest">Oldest Due First</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={showZeroBalance}
                onChange={(e) => setShowZeroBalance(e.target.checked)}
              />
              Show settled (₹0)
            </label>
          </div>
        </div>

        {/* Customer Due List */}
        <div className="due-list">
          {filteredRows.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={32} aria-hidden="true" />
              <p>No pending dues match your filter.</p>
            </div>
          ) : (
            filteredRows.map(({ customer, balance, oldestUnpaidDate }) => (
              <article key={customer.id} className="due-card">
                <div className="due-card-main">
                  <div>
                    <h3>{customer.name}</h3>
                    <p className="muted">
                      {customer.phone}
                      {customer.note ? ` • ${customer.note}` : ''}
                    </p>
                    {oldestUnpaidDate && balance > 0 && (
                      <p className="due-since">
                        <AlertCircle size={14} aria-hidden="true" /> Unpaid since{' '}
                        {formatDateShort(oldestUnpaidDate)}
                      </p>
                    )}
                  </div>
                  <div className="due-amount-block">
                    <span className="muted">Pending</span>
                    <strong className={balance > 0 ? 'text-danger' : 'text-success'}>
                      {formatINR(balance)}
                    </strong>
                  </div>
                </div>

                <div className="due-card-actions">
                  {balance > 0 && (
                    <>
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => openPayModal(customer, balance)}
                      >
                        <IndianRupee size={15} aria-hidden="true" /> Record Payment
                      </button>
                      <a
                        href={buildWhatsAppReminderUrl(
                          customer.phone,
                          customer.name,
                          balance,
                          settings.shopName,
                          settings.upiId
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-whatsapp btn-sm"
                      >
                        <MessageCircle size={15} aria-hidden="true" /> WhatsApp Reminder
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => openHistoryModal(customer)}
                  >
                    <History size={15} aria-hidden="true" /> View History
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      <dialog
        ref={payDialogRef}
        closedby="any"
        aria-labelledby="pay-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="pay-dialog-title">
            Record Payment {payTarget ? `— ${payTarget.customer.name}` : ''}
          </h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => payDialogRef.current?.close()}
          >
            Cancel
          </button>
        </div>
        {payTarget && (
          <form className="modal-form" onSubmit={submitPayment}>
            <p className="muted">
              Current pending balance: <strong>{formatINR(payTarget.balance)}</strong>
            </p>
            <label>
              Amount Received (₹)
              <input
                type="number"
                min="1"
                max={payTarget.balance}
                step="0.5"
                required
                autoFocus
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </label>
            <label>
              Payment Method
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as 'cash' | 'upi')}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI QR</option>
              </select>
            </label>
            {payMethod === 'upi' && Number(payAmount) > 0 && (
              <div className="upi-qr-box">
                <QRCodeSVG
                  value={buildUpiUrl(
                    settings.upiId,
                    settings.shopName,
                    Number(payAmount),
                    `Udhaar Repayment - ${payTarget.customer.name}`
                  )}
                  size={140}
                  includeMargin
                />
                <div className="upi-qr-details">
                  <strong>{formatINR(Number(payAmount))}</strong>
                  <span className="muted">{settings.upiId}</span>
                </div>
              </div>
            )}
            <label>
              Note (optional)
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="e.g. Paid by son"
              />
            </label>
            <button type="submit" className="btn-primary">
              Save Payment
            </button>
          </form>
        )}
      </dialog>

      {/* Customer History Modal */}
      <dialog
        ref={historyDialogRef}
        closedby="any"
        aria-labelledby="history-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="history-dialog-title">
            Ledger History {historyCustomer ? `— ${historyCustomer.name}` : ''}
          </h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => historyDialogRef.current?.close()}
          >
            Close
          </button>
        </div>
        {historyCustomer && (
          <div className="history-body">
            <h2>Bills Taken on Credit</h2>
            {historyBills.length === 0 ? (
              <p className="muted">No bills recorded yet.</p>
            ) : (
              <ul className="ledger-list">
                {historyBills.map((bill) => (
                  <li key={bill.id} className="ledger-item">
                    <div>
                      <strong>Bill #{bill.billNumber}</strong> • {formatDateShort(bill.createdAt)}
                      <div className="muted">
                        {bill.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', ')}
                      </div>
                    </div>
                    <div className="ledger-amounts">
                      <span>Total: {formatINR(bill.total)}</span>
                      <span className="text-danger">Due: {formatINR(bill.dueAmount)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <h2>Repayments Received</h2>
            {historyPayments.length === 0 ? (
              <p className="muted">No repayments recorded yet.</p>
            ) : (
              <ul className="ledger-list">
                {historyPayments.map((p) => (
                  <li key={p.id} className="ledger-item">
                    <div>
                      <strong>{p.method.toUpperCase()}</strong> • {formatDateShort(p.createdAt)}
                      {p.note && <div className="muted">{p.note}</div>}
                    </div>
                    <strong className="text-success">+ {formatINR(p.amount)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </dialog>

      {/* Add Customer Modal */}
      <dialog
        ref={addDialogRef}
        closedby="any"
        aria-labelledby="add-cust-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="add-cust-title">Add New Customer</h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => addDialogRef.current?.close()}
          >
            Cancel
          </button>
        </div>
        <form className="modal-form" onSubmit={handleAddCustomerSubmit}>
          <label>
            Full Name *
            <input
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Suresh Patel"
            />
          </label>
          <label>
            WhatsApp / Mobile Number *
            <input
              type="tel"
              inputMode="tel"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="10-digit mobile number"
            />
          </label>
          <label>
            Village / Landmark Note
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="e.g. Near primary school"
            />
          </label>
          <button type="submit" className="btn-primary">
            Save Customer
          </button>
        </form>
      </dialog>

      {/* Quick Udhaar Entry Modal */}
      <dialog
        ref={quickUdhaarRef}
        closedby="any"
        aria-labelledby="quick-udhaar-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="quick-udhaar-title">Quick Udhaar Entry</h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => quickUdhaarRef.current?.close()}
          >
            Cancel
          </button>
        </div>
        <form className="modal-form" onSubmit={handleQuickUdhaarSubmit}>
          <label>
            Customer *
            <select
              required
              value={quickCustId}
              onChange={(e) => setQuickCustId(e.target.value)}
            >
              <option value="">-- Choose customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount (₹) *
            <input
              type="number"
              min="1"
              step="1"
              required
              autoFocus
              value={quickAmount}
              onChange={(e) => setQuickAmount(e.target.value)}
              placeholder="e.g. 50"
            />
          </label>
          <label>
            What did they take?
            <input
              type="text"
              value={quickItemNote}
              onChange={(e) => setQuickItemNote(e.target.value)}
              placeholder="e.g. 1L Milk + Biscuit"
            />
          </label>
          <button type="submit" className="btn-primary">
            Add to Udhaar Book
          </button>
        </form>
      </dialog>
    </div>
  );
}
