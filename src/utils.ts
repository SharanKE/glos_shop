import { useEffect, type RefObject } from 'react';
import type { Bill, CreditPayment, Product } from './types';

export function formatINR(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
  }).format(rounded);
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function buildUpiUrl(
  upiId: string,
  shopName: string,
  amount: number,
  note = 'Shop Bill'
): string {
  const cleanUpi = upiId.trim() || 'shopkeeper@upi';
  const params = new URLSearchParams({
    pa: cleanUpi,
    pn: shopName.trim() || 'Kirana Store',
    cu: 'INR',
    tn: note,
  });
  if (amount > 0) {
    params.set('am', amount.toFixed(2));
  }
  return `upi://pay?${params.toString()}`;
}

export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

export function buildWhatsAppReminderUrl(
  phone: string,
  customerName: string,
  dueAmount: number,
  shopName: string,
  upiId: string
): string {
  const targetPhone = normalizeIndianPhone(phone);
  const text = `Namaste ${customerName} ji, your pending balance at ${shopName} is ${formatINR(
    dueAmount
  )}. You can pay via UPI (${upiId}) or at the shop. Thank you!`;
  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`;
}

export function getCustomerDueSummary(
  customerId: string,
  bills: Bill[],
  creditPayments: CreditPayment[]
): { balance: number; oldestUnpaidDate: string | null; totalBilledDue: number; totalRepaid: number } {
  const customerBills = bills.filter(
    (b) => !b.voided && b.customerId === customerId && b.dueAmount > 0
  );
  const totalBilledDue = customerBills.reduce((sum, b) => sum + b.dueAmount, 0);
  const totalRepaid = creditPayments
    .filter((p) => p.customerId === customerId)
    .reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, Math.round((totalBilledDue - totalRepaid) * 100) / 100);

  let oldestUnpaidDate: string | null = null;
  if (balance > 0 && customerBills.length > 0) {
    const sorted = [...customerBills].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    oldestUnpaidDate = sorted[0].createdAt;
  }

  return { balance, oldestUnpaidDate, totalBilledDue, totalRepaid };
}

export function getCartLineKey(productId: string, variantId?: string): string {
  return `${productId}::${variantId ?? 'base'}`;
}

export async function hashPin(pin: string): Promise<string> {
  const clean = pin.trim();
  if (!clean) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`eshwar-store:${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return clean;
}

export async function verifyPin(inputPin: string, storedValue?: string): Promise<boolean> {
  if (!storedValue) return true;
  const clean = inputPin.trim();
  if (storedValue === clean) return true;
  const hashed = await hashPin(clean);
  return storedValue === hashed;
}

export function getProductTotalStock(product: Product): number {
  if (product.variants && product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + v.stock, 0);
  }
  return product.stock;
}

export function hasLowStock(product: Product): boolean {
  if (product.variants && product.variants.length > 0) {
    return product.variants.some((v) => v.stock <= v.lowStockAt);
  }
  return product.stock <= product.lowStockAt;
}

export function getProductPriceSummary(product: Product): string {
  if (product.variants && product.variants.length > 0) {
    const prices = product.variants.map((v) => v.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    if (min === max) return `${formatINR(min)} / ${product.variants[0].unit}`;
    return `${formatINR(min)} – ${formatINR(max)}`;
  }
  return `${formatINR(product.price)} / ${product.unit}`;
}

/**
 * Fallback for browsers lacking native `<dialog closedby="any">` support.
 */
export function useDialogLightDismiss(
  dialogRef: RefObject<HTMLDialogElement | null>,
  onClose: () => void
) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', handleClose);
    }

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [dialogRef, onClose]);
}
