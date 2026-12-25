import type { Product } from './types';

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const PRESET_ITEM_PHOTOS: Record<string, { label: string; src: string }> = {
  atta: {
    label: 'Wheat Flour / Atta Bag',
    src: '/items/atta.jpg',
  },
  dal: {
    label: 'Dal / Pulses Bowl',
    src: '/items/dal.jpg',
  },
  rice: {
    label: 'Rice Bowl',
    src: '/items/rice.jpg',
  },
  oil: {
    label: 'Cooking Oil Bottle',
    src: '/items/oil.jpg',
  },
  sugar: {
    label: 'Sugar Bowl',
    src: '/items/sugar.jpg',
  },
  salt: {
    label: 'Salt Packet',
    src: '/items/salt.jpg',
  },
  tea: {
    label: 'Tea Cup & Leaves',
    src: '/items/tea.jpg',
  },
  biscuit: {
    label: 'Biscuit Pack',
    src: '/items/biscuit.jpg',
  },
  soap: {
    label: 'Bath Soap',
    src: '/items/soap.jpg',
  },
  milk: {
    label: 'Milk Pouch / Bottle',
    src: '/items/milk.jpg',
  },
  grocery: {
    label: 'General Grocery Basket',
    src: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90" width="120" height="90">
        <rect width="120" height="90" rx="12" fill="#ecfdf5"/>
        <path d="M28 38 L92 38 L84 70 L36 70 Z" fill="#16a34a"/>
        <path d="M42 38 L52 20 M78 38 L68 20" stroke="#15803d" stroke-width="4" stroke-linecap="round"/>
        <circle cx="48" cy="32" r="6" fill="#f97316"/>
        <circle cx="64" cy="31" r="7" fill="#ef4444"/>
      </svg>
    `),
  },
};

export const DEFAULT_PRODUCT_PHOTO_BY_ID: Record<string, string> = {
  p1: PRESET_ITEM_PHOTOS.atta.src,
  p2: PRESET_ITEM_PHOTOS.dal.src,
  p3: PRESET_ITEM_PHOTOS.rice.src,
  p4: PRESET_ITEM_PHOTOS.oil.src,
  p5: PRESET_ITEM_PHOTOS.sugar.src,
  p6: PRESET_ITEM_PHOTOS.salt.src,
  p7: PRESET_ITEM_PHOTOS.tea.src,
  p8: PRESET_ITEM_PHOTOS.biscuit.src,
  p9: PRESET_ITEM_PHOTOS.soap.src,
  p10: PRESET_ITEM_PHOTOS.milk.src,
};

export function getProductPhoto(product: Pick<Product, 'id' | 'name' | 'image'>): string {
  if (product.image) return product.image;
  if (DEFAULT_PRODUCT_PHOTO_BY_ID[product.id]) return DEFAULT_PRODUCT_PHOTO_BY_ID[product.id];

  const lower = product.name.toLowerCase();
  if (lower.includes('atta') || lower.includes('flour') || lower.includes('wheat') || lower.includes('poha') || lower.includes('rava')) return PRESET_ITEM_PHOTOS.atta.src;
  if (lower.includes('dal') || lower.includes('lentil') || lower.includes('pulse') || lower.includes('chana') || lower.includes('rajma')) return PRESET_ITEM_PHOTOS.dal.src;
  if (lower.includes('rice') || lower.includes('chawal')) return PRESET_ITEM_PHOTOS.rice.src;
  if (lower.includes('oil') || lower.includes('tel') || lower.includes('ghee')) return PRESET_ITEM_PHOTOS.oil.src;
  if (lower.includes('sugar') || lower.includes('cheeni') || lower.includes('jaggery') || lower.includes('gud')) return PRESET_ITEM_PHOTOS.sugar.src;
  if (lower.includes('salt') || lower.includes('namak')) return PRESET_ITEM_PHOTOS.salt.src;
  if (lower.includes('tea') || lower.includes('chai') || lower.includes('coffee')) return PRESET_ITEM_PHOTOS.tea.src;
  if (lower.includes('biscuit') || lower.includes('cookie') || lower.includes('chip') || lower.includes('namkeen') || lower.includes('bread')) return PRESET_ITEM_PHOTOS.biscuit.src;
  if (lower.includes('soap') || lower.includes('sabun') || lower.includes('detergent') || lower.includes('clean') || lower.includes('shampoo') || lower.includes('toothpaste')) return PRESET_ITEM_PHOTOS.soap.src;
  if (lower.includes('milk') || lower.includes('doodh') || lower.includes('curd') || lower.includes('drink') || lower.includes('juice')) return PRESET_ITEM_PHOTOS.milk.src;
  return PRESET_ITEM_PHOTOS.grocery.src;
}

/**
 * Resize an uploaded image file to a small thumbnail (max 240px) so offline storage stays fast.
 */
export function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 240;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}
