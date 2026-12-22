import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Trash2, Copy, Link2 } from 'lucide-react';
import type { ShopSettings, StoreState } from '../types';
import { useDialogLightDismiss } from '../utils';
import { SUPABASE_SQL_SETUP } from '../sync';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: ShopSettings;
  fullState: StoreState;
  onSaveSettings: (settings: ShopSettings) => void;
  onImportState: (state: StoreState) => void;
  onClearDemoData: () => void;
}

export function SettingsDialog({
  open,
  onClose,
  settings,
  fullState,
  onSaveSettings,
  onImportState,
  onClearDemoData,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [form, setForm] = useState<ShopSettings>(settings);
  const [importMsg, setImportMsg] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState('');

  useDialogLightDismiss(dialogRef, onClose);

  useEffect(() => {
    if (open && !dialogRef.current?.open) {
      dialogRef.current?.showModal();
    } else if (!open && dialogRef.current?.open) {
      dialogRef.current?.close();
    }
  }, [open]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onSaveSettings(form);
    onClose();
  }

  function handleExportBackup() {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `store-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StoreState;
        if (parsed && parsed.settings && Array.isArray(parsed.products) && Array.isArray(parsed.customers)) {
          onImportState(parsed);
          setImportMsg('Backup restored successfully!');
        } else {
          setImportMsg('Invalid backup file.');
        }
      } catch {
        setImportMsg('Could not read backup file.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="settings-title"
      className="modal-dialog"
    >
      <div className="modal-header">
        <h1 id="settings-title">Shop Settings &amp; Backup</h1>
        <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
      <form className="modal-form" onSubmit={handleSave}>
        <label>
          Shop Name *
          <input
            type="text"
            required
            value={form.shopName}
            onChange={(e) => setForm({ ...form, shopName: e.target.value })}
          />
        </label>
        <label>
          Merchant UPI ID (used for bill QR codes) *
          <input
            type="text"
            required
            value={form.upiId}
            onChange={(e) => setForm({ ...form, upiId: e.target.value })}
            placeholder="e.g. yourshop@okicici"
          />
        </label>
        <label>
          Shop Phone
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </label>
        <label>
          Village / Address
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </label>
        <div className="form-row-2">
          <label>
            Store Login Email
            <input
              type="email"
              value={form.ownerEmail ?? 'store@graminshop.in'}
              onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
            />
          </label>
          <label>
            Store Login Password
            <input
              type="password"
              value={form.ownerPassword ?? '1234'}
              onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
            />
          </label>
        </div>
        <div className="form-row-2">
          <label>
            Counter PIN Lock (optional 4 digits)
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={form.counterPin ?? ''}
              onChange={(e) => setForm({ ...form, counterPin: e.target.value.replace(/\D/g, '') })}
              placeholder="Leave blank for no PIN"
            />
          </label>
          <label>
            Language
            <select
              value={form.language ?? 'en'}
              onChange={(e) => setForm({ ...form, language: e.target.value as 'en' | 'hi' })}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </label>
        </div>

        <details className="cloud-details">
          <summary>Cloud Sync &amp; Customer Website (Optional Supabase)</summary>
          <div className="cloud-fields">
            <label>
              Supabase Project URL
              <input
                type="url"
                value={form.supabaseUrl ?? ''}
                onChange={(e) => setForm({ ...form, supabaseUrl: e.target.value })}
                placeholder="https://xyz.supabase.co"
              />
            </label>
            <label>
              Supabase Anon Key
              <input
                type="password"
                value={form.supabaseAnonKey ?? ''}
                onChange={(e) => setForm({ ...form, supabaseAnonKey: e.target.value })}
                placeholder="eyJ..."
              />
            </label>
            <div className="backup-actions">
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(SUPABASE_SQL_SETUP);
                  setCopiedMsg('SQL setup script copied!');
                }}
              >
                <Copy size={14} aria-hidden="true" /> Copy SQL Setup Script
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  const url = `${window.location.origin}${window.location.pathname}?mode=customer`;
                  navigator.clipboard?.writeText(url);
                  setCopiedMsg(`Customer link copied: ${url}`);
                }}
              >
                <Link2 size={14} aria-hidden="true" /> Copy Customer Order Link
              </button>
            </div>
            {copiedMsg && <span className="muted">{copiedMsg}</span>}
          </div>
        </details>

        <button type="submit" className="btn-primary">
          Save Settings
        </button>
      </form>

      <hr className="divider" />

      <div className="backup-section">
        <h2>Offline Data Backup</h2>
        <p className="muted">
          Download a copy of your items, bills, and customer udhaar book anytime.
        </p>
        <div className="backup-actions">
          <button type="button" className="btn-secondary" onClick={handleExportBackup}>
            <Download size={16} aria-hidden="true" /> Export Backup (.json)
          </button>
          <label className="btn-secondary file-btn">
            <Upload size={16} aria-hidden="true" /> Restore Backup
            <input type="file" accept=".json,application/json" onChange={handleImportBackup} hidden />
          </label>
          {!confirmClear ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={16} aria-hidden="true" /> Clear Demo Bills &amp; Start Fresh
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onClearDemoData();
                setConfirmClear(false);
                setImportMsg('Demo bills, customers, and orders cleared. Your items & photos are kept!');
              }}
            >
              Confirm Clear Demo Data
            </button>
          )}
        </div>
        {importMsg && <p className="muted">{importMsg}</p>}
      </div>
    </dialog>
  );
}
