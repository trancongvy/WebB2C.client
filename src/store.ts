import { useSyncExternalStore } from 'react';
import { previewTheme } from './api';
import type { ProductCardData } from './types';

// Kho nhỏ dựa trên localStorage + useSyncExternalStore: giỏ hàng, phiên khách hàng, cấu hình Build PC.
function createStore<T>(key: string, initial: T) {
  let value: T = (() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  })();
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T | ((v: T) => T)) {
      value = typeof next === 'function' ? (next as (v: T) => T)(value) : next;
      localStorage.setItem(key, JSON.stringify(value));
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

// ---------------------------------------------------------------- Giỏ hàng
export interface CartLine {
  productId: number;
  slug: string;
  name: string;
  sku: string;
  price: number;
  imageUrl?: string | null;
  icon?: string | null;
  quantity: number;
  buildName?: string | null;
  saleMode?: string;
  options?: Record<string, string>;
}
export const optionText = (o?: Record<string, string>) => Object.entries(o ?? {}).map(([k, v]) => `${k}: ${v}`).join(', ');

// Xem thử theme dùng giỏ riêng để hàng mẫu của ngành khác không lẫn vào giỏ thật.
export const cartStore = createStore<CartLine[]>(previewTheme ? 'wb2c.previewCart' : 'wb2c.cart', []);
/** Mã giảm giá khách bấm lưu ở trang chủ, tự điền vào giỏ hàng. */
export const voucherStore = createStore<string>('wb2c.voucher', '');

export const cart = {
  add(p: Pick<ProductCardData, 'id' | 'slug' | 'name' | 'sku' | 'price' | 'imageUrl' | 'categoryIcon'> & { saleMode?: string }, quantity = 1, buildName?: string, options?: Record<string, string>, addPrice = 0) {
    const same = (l: CartLine) => l.productId === p.id && (l.buildName ?? null) === (buildName ?? null) && optionText(l.options) === optionText(options);
    cartStore.set((lines) => {
      const i = lines.findIndex(same);
      if (i >= 0) return lines.map((l, j) => (j === i ? { ...l, quantity: l.quantity + quantity } : l));
      return [...lines, { productId: p.id, slug: p.slug, name: p.name, sku: p.sku, price: p.price + addPrice, imageUrl: p.imageUrl, icon: p.categoryIcon, quantity, buildName, options, saleMode: p.saleMode }];
    });
    toast('Đã thêm sản phẩm vào giỏ hàng');
  },
  setQty: (index: number, q: number) => cartStore.set((ls) => ls.map((l, i) => (i === index ? { ...l, quantity: Math.max(1, q) } : l))),
  remove: (index: number) => cartStore.set((ls) => ls.filter((_, i) => i !== index)),
  /** Máy chủ báo giá đã đổi so với lúc khách bỏ vào giỏ. */
  reprice: (rows: { index: number; productId: number; price: number }[]) =>
    cartStore.set((ls) =>
      ls.map((l, i) => {
        const r = rows.find((x) => x.index === i && x.productId === l.productId);
        return r ? { ...l, price: r.price } : l;
      }),
    ),
  clear: () => cartStore.set([]),
};

export const useCart = () => useSyncExternalStore(cartStore.subscribe, cartStore.get);

// ---------------------------------------------------------------- Khách hàng
export interface CustomerInfo {
  id: number;
  fullName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  /** Số do khách tự khai (đăng nhập Google/Zalo) thì được sửa. */
  canEditPhone?: boolean;
}
export const customerStore = createStore<CustomerInfo | null>('wb2c.customer', null);
export const useCustomer = () => useSyncExternalStore(customerStore.subscribe, customerStore.get);

// ---------------------------------------------------------------- Build PC: 5 cấu hình, mỗi cấu hình là map slotId → dòng chọn
export interface BuildPick {
  product: ProductCardData;
  quantity: number;
}
export type BuildConfig = Record<number, BuildPick>;
export const buildStore = createStore<{ active: number; configs: BuildConfig[] }>('wb2c.buildpc', { active: 0, configs: [{}, {}, {}, {}, {}] });
export const useBuild = () => useSyncExternalStore(buildStore.subscribe, buildStore.get);

// ---------------------------------------------------------------- Thông báo nổi
type Toast = { id: number; text: string; kind: 'ok' | 'err' };
const toastStore = createStore<Toast[]>('wb2c.toast', []);
toastStore.set([]);
export function toast(text: string, kind: 'ok' | 'err' = 'ok') {
  const id = Date.now() + Math.random();
  toastStore.set((t) => [...t, { id, text, kind }]);
  setTimeout(() => toastStore.set((t) => t.filter((x) => x.id !== id)), 3000);
}
export const useToasts = () => useSyncExternalStore(toastStore.subscribe, toastStore.get);
