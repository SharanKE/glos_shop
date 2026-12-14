import { useMemo, useRef, useState } from 'react';
import { PackagePlus, AlertTriangle, Pencil, Trash2, Search, Upload, Plus } from 'lucide-react';
import type { Product, ProductVariant, UnitType } from '../types';
import {
  getProductPriceSummary,
  getProductTotalStock,
  hasLowStock,
  useDialogLightDismiss,
} from '../utils';
import { getProductPhoto, PRESET_ITEM_PHOTOS, resizeImageFile } from '../itemPhotos';

interface InventoryViewProps {
  products: Product[];
  onSaveProduct: (product: Omit<Product, 'id'>, existingId?: string) => void;
  onDeleteProduct: (id: string) => void;
}

const UNITS: UnitType[] = ['kg', 'g', 'L', 'ml', 'packet', 'piece'];

export function InventoryView({
  products,
  onSaveProduct,
  onDeleteProduct,
}: InventoryViewProps) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState<UnitType>('kg');
  const [stock, setStock] = useState('');
  const [lowStockAt, setLowStockAt] = useState('10');
  const [category, setCategory] = useState('Essentials');
  const [barcode, setBarcode] = useState('');
  const [image, setImage] = useState<string>('');
  const [variants, setVariants] = useState<ProductVariant[]>([]);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  useDialogLightDismiss(dialogRef, () => setEditingId(undefined));

  const lowStockItems = useMemo(
    () => products.filter((p) => hasLowStock(p)),
    [products]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.variants?.some((v) => v.name.toLowerCase().includes(q)) ?? false)
    );
  }, [products, query]);

  function openNew() {
    setEditingId(undefined);
    setName('');
    setPrice('');
    setUnit('kg');
    setStock('20');
    setLowStockAt('5');
    setCategory('Essentials');
    setBarcode('');
    setImage('');
    setVariants([]);
    dialogRef.current?.showModal();
  }

  function openEdit(p: Product) {
    setEditingId(p.id);
    setName(p.name);
    setPrice(String(p.price));
    setUnit(p.unit);
    setStock(String(p.stock));
    setLowStockAt(String(p.lowStockAt));
    setCategory(p.category);
    setBarcode(p.barcode ?? '');
    setImage(p.image ?? getProductPhoto(p));
    setVariants(p.variants ? p.variants.map((v) => ({ ...v })) : []);
    dialogRef.current?.showModal();
  }

  function addEmptyVariant() {
    setVariants((prev) => [
      ...prev,
      {
        id: `v-${Date.now()}-${prev.length}`,
        name: '',
        price: Number(price) || 20,
        unit,
        stock: 10,
        lowStockAt: 5,
      },
    ]);
  }

  function updateVariant(idx: number, patch: Partial<ProductVariant>) {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  }

  function removeVariant(idx: number) {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageFile(file);
      setImage(resized);
    } catch {
      // Ignore invalid image files
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedVariants = variants.filter((v) => v.name.trim() && v.price > 0);
    const numPrice = Number(price) || cleanedVariants[0]?.price || 0;
    const numStock =
      cleanedVariants.length > 0
        ? cleanedVariants.reduce((s, v) => s + v.stock, 0)
        : Number(stock);
    const numLow = Number(lowStockAt);
    if (!name.trim() || !Number.isFinite(numPrice) || numPrice <= 0) return;

    onSaveProduct(
      {
        name: name.trim(),
        price: numPrice,
        unit,
        stock: Number.isFinite(numStock) ? Math.max(0, numStock) : 0,
        lowStockAt: Number.isFinite(numLow) ? Math.max(0, numLow) : 5,
        category: category.trim() || 'General',
        barcode: barcode.trim() || undefined,
        image: image || undefined,
        variants: cleanedVariants.length > 0 ? cleanedVariants : undefined,
      },
      editingId
    );
    dialogRef.current?.close();
  }

  return (
    <div className="inventory-page">
      {lowStockItems.length > 0 && (
        <div className="warning-banner" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Low Stock Alert ({lowStockItems.length} items):</strong>{' '}
            {lowStockItems.map((i) => `${i.name} (${getProductTotalStock(i)} ${i.unit})`).join(', ')}
          </div>
        </div>
      )}

      <div className="panel">
        <div className="udhaar-toolbar">
          <search className="search-bar">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items, category, or barcode..."
              aria-label="Search inventory"
            />
          </search>
          <button type="button" className="btn-primary" onClick={openNew}>
            <PackagePlus size={18} aria-hidden="true" /> Add New Item
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Barcode</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const isLow = hasLowStock(p);
                const totalStock = getProductTotalStock(p);
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="item-name-cell">
                        <img
                          src={getProductPhoto(p)}
                          alt={p.name}
                          width={48}
                          height={36}
                          className="item-thumb"
                        />
                        <div>
                          <strong>{p.name}</strong>
                          {p.variants && p.variants.length > 0 && (
                            <div className="muted">
                              {p.variants.map((v) => v.name).join(' • ')}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td>{getProductPriceSummary(p)}</td>
                    <td>
                      <span className={`stock-tag ${isLow ? 'low' : ''}`}>
                        {totalStock} {p.unit}
                      </span>
                    </td>
                    <td className="muted">{p.barcode || '—'}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil size={14} aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          className="icon-btn-danger"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => onDeleteProduct(p.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="item-dialog-title"
        className="modal-dialog"
      >
        <div className="modal-header">
          <h1 id="item-dialog-title">{editingId ? 'Edit Item' : 'Add New Item'}</h1>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
        </div>
        <form className="modal-form" onSubmit={handleSubmit}>
          <label>
            Item Name *
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Besan (Gram Flour)"
            />
          </label>
          <div className="form-row-2">
            <label>
              Price (₹) *
              <input
                type="number"
                min="0.5"
                step="0.5"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <label>
              Unit
              <select value={unit} onChange={(e) => setUnit(e.target.value as UnitType)}>
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-row-2">
            <label>
              Current Stock
              <input
                type="number"
                min="0"
                step="0.5"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
              />
            </label>
            <label>
              Low Stock Alert At
              <input
                type="number"
                min="0"
                step="1"
                value={lowStockAt}
                onChange={(e) => setLowStockAt(e.target.value)}
              />
            </label>
          </div>
          <div className="form-row-2">
            <label>
              Category
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Grains & Flour"
              />
            </label>
            <label>
              Barcode (optional)
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Scan or type barcode"
              />
            </label>
          </div>
          <div className="photo-picker">
            <span className="photo-picker-label">Item Photo (Pick an icon or upload a photo)</span>
            <div className="photo-picker-row">
              {Object.entries(PRESET_ITEM_PHOTOS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  title={preset.label}
                  aria-label={preset.label}
                  className={`photo-option ${image === preset.src ? 'selected' : ''}`}
                  onClick={() => setImage(preset.src)}
                >
                  <img src={preset.src} alt="" width={48} height={36} />
                </button>
              ))}
              <label className="btn-secondary btn-sm file-btn">
                <Upload size={14} aria-hidden="true" /> Upload Photo
                <input type="file" accept="image/*" onChange={handlePhotoUpload} hidden />
              </label>
            </div>
          </div>
          <div className="variant-editor-section">
            <div className="customer-select-header">
              <span className="photo-picker-label">
                Brands / Pack Sizes (optional, e.g. Good Day, Marie Light)
              </span>
              <button type="button" className="btn-secondary btn-sm" onClick={addEmptyVariant}>
                <Plus size={14} aria-hidden="true" /> Add Brand / Pack
              </button>
            </div>
            {variants.map((v, idx) => (
              <div key={v.id} className="variant-editor-row">
                <input
                  type="text"
                  placeholder="Brand / Pack name *"
                  value={v.name}
                  onChange={(e) => updateVariant(idx, { name: e.target.value })}
                  aria-label="Brand or pack name"
                />
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  placeholder="₹ Price"
                  value={v.price}
                  onChange={(e) => updateVariant(idx, { price: Number(e.target.value) })}
                  aria-label="Brand price"
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Stock"
                  value={v.stock}
                  onChange={(e) => updateVariant(idx, { stock: Number(e.target.value) })}
                  aria-label="Brand stock"
                />
                <button
                  type="button"
                  className="icon-btn-danger"
                  aria-label="Remove brand"
                  onClick={() => removeVariant(idx)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <button type="submit" className="btn-primary">
            {editingId ? 'Update Item' : 'Save Item'}
          </button>
        </form>
      </dialog>
    </div>
  );
}
