import { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, MessageCircle, Search, Receipt, Ban } from 'lucide-react';
import type { Bill, Customer, ShopSettings } from '../types';
import { buildUpiUrl, formatDateShort, formatINR, normalizeIndianPhone, useDialogLightDismiss } from '../utils';
import { t } from '../i18n';

interface SalesHistoryViewProps {
  settings: ShopSettings;
  bills: Bill[];
  customers: Customer[];
  onVoidBill: (billId: string) => void;
}

export function SalesHistoryView({ settings, bills, customers, onVoidBill }: SalesHistoryViewProps) {
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('today');
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const receiptDialogRef = useRef<HTMLDialogElement | null>(null);

  useDialogLightDismiss(receiptDialogRef, () => {
    setSelectedBill(null);
    setConfirmVoid(false);
  });

  const [todayKey] = useState(() => new Date().toISOString().slice(0, 10));

  const todaySummary = useMemo(() => {
    const todaysBills = bills.filter((b) => !b.voided && b.createdAt.slice(0, 10) === todayKey);
    let cash = 0;
    let upi = 0;
    let udhaar = 0;
    let totalSales = 0;

    for (const b of todaysBills) {
      totalSales += b.total;
      udhaar += b.dueAmount;
      if (b.paymentMethod === 'upi') {
        upi += b.paidAmount;
      } else {
        cash += b.paidAmount;
      }
    }

    return {
      count: todaysBills.length,
      totalSales,
      cash,
      upi,
      udhaar,
    };
  }, [bills, todayKey]);

  const filteredBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bills.filter((b) => {
      if (dateFilter === 'today' && b.createdAt.slice(0, 10) !== todayKey) return false;
      if (!q) return true;
      return (
        String(b.billNumber).includes(q) ||
        (b.customerName && b.customerName.toLowerCase().includes(q)) ||
        b.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [bills, dateFilter, todayKey, query]);

  function openReceipt(bill: Bill) {
    setSelectedBill(bill);
    setConfirmVoid(false);
    receiptDialogRef.current?.showModal();
  }

  function buildBillWhatsAppUrl(bill: Bill): string {
    const lines = bill.items
      .map((i) => `• ${i.name} × ${i.qty} ${i.unit} = ${formatINR(i.price * i.qty)}`)
      .join('\n');
    const msg = `*${settings.shopName}*\nBill #${bill.billNumber} (${formatDateShort(
      bill.createdAt
    )})\n${lines}\n\n*Total: ${formatINR(bill.total)}*\nPaid: ${formatINR(
      bill.paidAmount
    )}\nDue: ${formatINR(bill.dueAmount)}\nUPI ID: ${settings.upiId}\nThank you!`;
    const customerPhone = bill.customerId
      ? customers.find((c) => c.id === bill.customerId)?.phone
      : undefined;
    if (customerPhone) {
      return `https://wa.me/${normalizeIndianPhone(customerPhone)}?text=${encodeURIComponent(msg)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  return (
    <div className="sales-page">
      <div className="summary-cards">
        <div className="stat-card">
          <span className="stat-label">{t(settings.language, 'todayTotalSales')} ({todaySummary.count} bills)</span>
          <strong className="stat-value">{formatINR(todaySummary.totalSales)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t(settings.language, 'cashCollected')}</span>
          <strong className="stat-value text-success">{formatINR(todaySummary.cash)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t(settings.language, 'upiCollected')}</span>
          <strong className="stat-value text-success">{formatINR(todaySummary.upi)}</strong>
        </div>
        <div className="stat-card highlight">
          <span className="stat-label">{t(settings.language, 'udhaarGiven')}</span>
          <strong className="stat-value text-danger">{formatINR(todaySummary.udhaar)}</strong>
        </div>
      </div>

      <div className="panel">
        <div className="udhaar-toolbar">
          <search className="search-bar">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by bill #, customer name, or item..."
              aria-label="Search bills"
            />
          </search>

          <div className="pill-row">
            <button
              type="button"
              className={`pill ${dateFilter === 'today' ? 'active' : ''}`}
              onClick={() => setDateFilter('today')}
            >
              Today
            </button>
            <button
              type="button"
              className={`pill ${dateFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDateFilter('all')}
            >
              All Bills ({bills.length})
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-hint">
                    No bills found for this filter.
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => (
                  <tr key={bill.id}>
                    <td>
                      <strong>#{bill.billNumber}</strong>
                    </td>
                    <td>{formatDateShort(bill.createdAt)}</td>
                    <td>{bill.customerName || 'Walk-in Customer'}</td>
                    <td className="muted">
                      {bill.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
                    </td>
                    <td>
                      <strong>{formatINR(bill.total)}</strong>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          bill.voided
                            ? ''
                            : bill.paymentStatus === 'paid'
                            ? 'packed'
                            : bill.paymentStatus === 'partial'
                            ? 'pending'
                            : ''
                        }`}
                      >
                        {bill.voided
                          ? 'VOIDED'
                          : bill.paymentStatus === 'paid'
                          ? `Paid (${bill.paymentMethod.toUpperCase()})`
                          : bill.paymentStatus === 'partial'
                          ? `Due ${formatINR(bill.dueAmount)}`
                          : `Udhaar ${formatINR(bill.dueAmount)}`}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => openReceipt(bill)}
                        >
                          <Receipt size={14} aria-hidden="true" /> Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Receipt Modal */}
      <dialog
        ref={receiptDialogRef}
        closedby="any"
        aria-labelledby="receipt-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header no-print">
          <h1 id="receipt-dialog-title">
            {selectedBill ? `Bill #${selectedBill.billNumber} Receipt` : 'Receipt'}
          </h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => receiptDialogRef.current?.close()}
          >
            Close
          </button>
        </div>

        {selectedBill && (
          <div className="receipt-printable">
            <div className="receipt-header">
              <h2>{settings.shopName}</h2>
              <p className="muted">{settings.address}</p>
              <p className="muted">Ph: {settings.phone}</p>
              <p>
                <strong>Bill #{selectedBill.billNumber}</strong> •{' '}
                {formatDateShort(selectedBill.createdAt)}
              </p>
              {selectedBill.customerName && <p>Customer: {selectedBill.customerName}</p>}
            </div>

            <table className="receipt-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {selectedBill.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td>{item.name}</td>
                    <td>
                      {item.qty} {item.unit}
                    </td>
                    <td>{formatINR(item.price * item.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="receipt-totals">
              <div>
                <span>Total:</span>
                <strong>{formatINR(selectedBill.total)}</strong>
              </div>
              <div>
                <span>Paid:</span>
                <span>{formatINR(selectedBill.paidAmount)}</span>
              </div>
              {selectedBill.dueAmount > 0 && (
                <div className="text-danger">
                  <span>Pending Due:</span>
                  <strong>{formatINR(selectedBill.dueAmount)}</strong>
                </div>
              )}
            </div>

            {(selectedBill.dueAmount > 0 || selectedBill.paymentMethod === 'upi') && (
              <div className="receipt-qr">
                <QRCodeSVG
                  value={buildUpiUrl(
                    settings.upiId,
                    settings.shopName,
                    selectedBill.dueAmount > 0 ? selectedBill.dueAmount : selectedBill.total,
                    `Bill #${selectedBill.billNumber}`
                  )}
                  size={130}
                  includeMargin
                />
                <span className="muted">Scan to Pay ({settings.upiId})</span>
              </div>
            )}

            <div className="receipt-actions no-print">
              <button type="button" className="btn-primary" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" /> {t(settings.language, 'printReceipt')}
              </button>
              <a
                href={buildBillWhatsAppUrl(selectedBill)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-whatsapp"
              >
                <MessageCircle size={16} aria-hidden="true" /> {t(settings.language, 'shareWhatsapp')}
              </a>
              {!selectedBill.voided &&
                (!confirmVoid ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setConfirmVoid(true)}
                  >
                    <Ban size={16} aria-hidden="true" /> {t(settings.language, 'voidBill')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      onVoidBill(selectedBill.id);
                      receiptDialogRef.current?.close();
                    }}
                  >
                    Confirm Void &amp; Restore Stock
                  </button>
                ))}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
