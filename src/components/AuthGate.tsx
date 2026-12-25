import { useState } from 'react';
import { Store, User, Lock, Phone, Mail, MessageCircle, MapPin, LogIn, UserPlus } from 'lucide-react';
import type { Customer, ShopSettings } from '../types';
import { hashPin, verifyPin } from '../utils';

interface AuthGateProps {
  settings: ShopSettings;
  customers: Customer[];
  initialPortal: 'store' | 'customer';
  onBackToBrowse?: () => void;
  onLoginStore: () => void;
  onLoginCustomer: (customer: Customer) => void;
  onRegisterCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => Customer;
}

export function AuthGate({
  settings,
  customers,
  initialPortal,
  onBackToBrowse,
  onLoginStore,
  onLoginCustomer,
  onRegisterCustomer,
}: AuthGateProps) {
  const [portal, setPortal] = useState<'store' | 'customer'>(initialPortal);
  const [custMode, setCustMode] = useState<'register' | 'login'>('register');

  // Store Owner Login
  const [storeIdentifier, setStoreIdentifier] = useState('');
  const [storePassword, setStorePassword] = useState('');
  const [storeError, setStoreError] = useState('');

  // Customer Login
  const [custIdentifier, setCustIdentifier] = useState('');
  const [custLoginPass, setCustLoginPass] = useState('');

  // Customer Register
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [custError, setCustError] = useState('');

  function handleStoreSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStoreError('');
    const id = storeIdentifier.trim().toLowerCase();
    const expectedEmail = (settings.ownerEmail || 'store@graminshop.in').trim().toLowerCase();
    const expectedPhone = settings.phone.trim();
    const expectedPass = settings.ownerPassword || '1234';

    const idMatches = id === expectedEmail || id === expectedPhone;
    if (!idMatches || storePassword !== expectedPass) {
      setStoreError('Invalid store email/phone or password.');
      return;
    }
    onLoginStore();
  }

  async function handleCustomerLogin(e: React.FormEvent) {
    e.preventDefault();
    setCustError('');
    const q = custIdentifier.trim().toLowerCase();
    const qDigits = custIdentifier.replace(/\D/g, '').slice(-10);
    const found = customers.find(
      (c) =>
        (qDigits.length >= 10 && c.phone.replace(/\D/g, '').slice(-10) === qDigits) ||
        c.phone.trim() === q ||
        (c.email && c.email.trim().toLowerCase() === q)
    );
    if (!found) {
      setCustError('No customer account found with this phone or email. Please Register first.');
      return;
    }
    const ok = await verifyPin(custLoginPass, found.password);
    if (!ok) {
      setCustError('Incorrect 4-digit PIN.');
      return;
    }
    onLoginCustomer(found);
  }

  async function handleCustomerRegister(e: React.FormEvent) {
    e.preventDefault();
    setCustError('');
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const cleanWa = sameAsPhone ? cleanPhone : whatsappNumber.replace(/\D/g, '').slice(-10);

    if (!name.trim() || cleanPhone.length < 10) {
      setCustError('Please enter your full name and a valid 10-digit phone number.');
      return;
    }
    if (email.trim() && !email.includes('@')) {
      setCustError('Please enter a valid email address.');
      return;
    }
    if (cleanWa.length < 10) {
      setCustError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (!regPassword.trim() || regPassword.trim().length < 4) {
      setCustError('Please create a 4-digit PIN (at least 4 characters).');
      return;
    }

    const existing = customers.find(
      (c) =>
        c.phone.replace(/\D/g, '').slice(-10) === cleanPhone ||
        (email.trim() && c.email && c.email.trim().toLowerCase() === email.trim().toLowerCase())
    );
    if (existing) {
      setCustError('An account with this phone or email already exists. Please Sign In.');
      return;
    }

    const hashedPin = await hashPin(regPassword.trim());
    const created = onRegisterCustomer({
      name: name.trim(),
      phone: cleanPhone,
      email: email.trim() || undefined,
      whatsappNumber: cleanWa,
      password: hashedPin,
      note: address.trim(),
    });
    onLoginCustomer(created);
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <Store size={28} aria-hidden="true" />
          <div style={{ flex: 1 }}>
            <h1>{settings.shopName}</h1>
            <p className="muted">{settings.address}</p>
          </div>
          {onBackToBrowse && (
            <button type="button" className="btn-secondary btn-sm" onClick={onBackToBrowse}>
              ← Browse Store
            </button>
          )}
        </div>

        <div className="auth-portal-tabs" role="tablist" aria-label="Login Portal">
          <button
            type="button"
            role="tab"
            aria-selected={portal === 'customer'}
            className={`pill ${portal === 'customer' ? 'active' : ''}`}
            onClick={() => {
              setPortal('customer');
              setCustError('');
            }}
          >
            <User size={15} aria-hidden="true" /> Customer Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={portal === 'store'}
            className={`pill ${portal === 'store' ? 'active' : ''}`}
            onClick={() => {
              setPortal('store');
              setStoreError('');
            }}
          >
            <Store size={15} aria-hidden="true" /> Store Owner Login
          </button>
        </div>

        {portal === 'store' ? (
          <form className="modal-form" onSubmit={handleStoreSubmit}>
            <h2>Store Account Sign In</h2>
            <p className="muted">
              Sign in to manage Counter Billing, Udhaar Book, Stock, and incoming Customer Orders.
            </p>
            <label>
              <span className="field-label">
                <Mail size={14} aria-hidden="true" /> Store Email or Phone *
              </span>
              <input
                type="text"
                required
                autoFocus
                value={storeIdentifier}
                onChange={(e) => setStoreIdentifier(e.target.value)}
                placeholder={settings.phone || 'store@graminshop.in'}
              />
            </label>
            <label>
              <span className="field-label">
                <Lock size={14} aria-hidden="true" /> Store Password / PIN *
              </span>
              <input
                type="password"
                required
                value={storePassword}
                onChange={(e) => setStorePassword(e.target.value)}
                placeholder="Enter store password"
              />
            </label>
            {storeError && (
              <p className="error-msg" role="alert">
                {storeError}
              </p>
            )}
            <button type="submit" className="btn-primary btn-lg">
              <LogIn size={16} aria-hidden="true" /> Sign In to Store
            </button>
            <p className="muted auth-hint">
              Default store login: <strong>{settings.phone}</strong> or{' '}
              <strong>{settings.ownerEmail || 'store@graminshop.in'}</strong> • Password:{' '}
              <strong>{settings.ownerPassword || '1234'}</strong> (change in Settings)
            </p>
          </form>
        ) : (
          <div className="cust-auth-box">
            <div className="subtab-bar">
              <button
                type="button"
                className={`pill ${custMode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setCustMode('register');
                  setCustError('');
                }}
              >
                <UserPlus size={14} aria-hidden="true" /> New Customer
              </button>
              <button
                type="button"
                className={`pill ${custMode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setCustMode('login');
                  setCustError('');
                }}
              >
                <LogIn size={14} aria-hidden="true" /> Returning Customer
              </button>
            </div>

            {custMode === 'register' ? (
              <form className="modal-form" onSubmit={handleCustomerRegister}>
                <h2>Create Customer Account</h2>
                <label>
                  <span className="field-label">
                    <User size={14} aria-hidden="true" /> Full Name *
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                  />
                </label>
                <div className="form-row-2">
                  <label>
                    <span className="field-label">
                      <Phone size={14} aria-hidden="true" /> Phone Number *
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile"
                    />
                  </label>
                  <label>
                    <span className="field-label">
                      <Mail size={14} aria-hidden="true" /> Email (optional)
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                    />
                  </label>
                </div>

                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => setSameAsPhone(e.target.checked)}
                  />
                  WhatsApp number is same as Phone number
                </label>

                {!sameAsPhone && (
                  <label>
                    <span className="field-label">
                      <MessageCircle size={14} aria-hidden="true" /> WhatsApp Number *
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="10-digit WhatsApp number"
                    />
                  </label>
                )}

                <label>
                  <span className="field-label">
                    <MapPin size={14} aria-hidden="true" /> Village / House / Landmark *
                  </span>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Near Mandir, East Tola"
                  />
                </label>

                <label>
                  <span className="field-label">
                    <Lock size={14} aria-hidden="true" /> Create 4-Digit PIN *
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="e.g. 1234"
                  />
                </label>

                {custError && (
                  <div className="error-msg" role="alert">
                    <p>{custError}</p>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => {
                        if (custIdentifier.includes('@')) {
                          setEmail(custIdentifier.trim());
                        } else {
                          setPhone(custIdentifier.trim());
                        }
                        setRegPassword(custLoginPass);
                        setCustMode('register');
                        setCustError('');
                      }}
                    >
                      New here? Create Customer Account →
                    </button>
                  </div>
                )}

                <button type="submit" className="btn-primary btn-lg">
                  <UserPlus size={16} aria-hidden="true" /> Register &amp; Start Ordering
                </button>
              </form>
            ) : (
              <form className="modal-form" onSubmit={handleCustomerLogin}>
                <h2>Customer Sign In</h2>
                <label>
                  <span className="field-label">
                    <Phone size={14} aria-hidden="true" /> Phone Number or Email *
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={custIdentifier}
                    onChange={(e) => setCustIdentifier(e.target.value)}
                    placeholder="Enter phone or email"
                  />
                </label>
                <label>
                  <span className="field-label">
                    <Lock size={14} aria-hidden="true" /> Password / PIN *
                  </span>
                  <input
                    type="password"
                    required
                    value={custLoginPass}
                    onChange={(e) => setCustLoginPass(e.target.value)}
                    placeholder="Enter your password or PIN"
                  />
                </label>
                {custError && (
                  <div className="error-msg" role="alert">
                    <p>{custError}</p>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => {
                        if (custIdentifier.includes('@')) {
                          setEmail(custIdentifier.trim());
                        } else {
                          setPhone(custIdentifier.trim());
                        }
                        setRegPassword(custLoginPass);
                        setCustMode('register');
                        setCustError('');
                      }}
                    >
                      New here? Create Customer Account →
                    </button>
                  </div>
                )}
                <button type="submit" className="btn-primary btn-lg">
                  <LogIn size={16} aria-hidden="true" /> Sign In
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
