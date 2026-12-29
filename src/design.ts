import { useSyncExternalStore } from 'react';
import type { Panel, Theme } from './types';

/**
 * Bản nháp do màn thiết kế (admin/designer.tsx) gửi sang khung xem thử. Có bản nháp thì trang khách vẽ theo nó
 * thay cho dữ liệu máy chủ; khách bình thường không bao giờ có.
 */
export interface Draft {
  theme: Theme;
  panels: Panel[];
}
let draft: Draft | null = null;
const listeners = new Set<() => void>();
export const setDraft = (d: Draft) => {
  draft = d;
  listeners.forEach((f) => f());
};
export const useDraft = () =>
  useSyncExternalStore(
    (f) => (listeners.add(f), () => listeners.delete(f)),
    () => draft,
  );

/** Tin nhắn hợp lệ giữa màn thiết kế và khung xem thử: cùng website và đúng cửa sổ. Thư mục HTML nhúng có origin "null" nên không giả được. */
export const isDesignMessage = (e: MessageEvent, from: Window | null | undefined) => e.origin === location.origin && !!from && e.source === from && !!e.data?.wb2c;

/** Các khối của một trang (gồm khối khai cho mọi trang), đã lọc theo giao diện. */
export const panelsFor = (all: Panel[], page: string, theme: string) =>
  all.filter((p) => (p.pageKey === page || p.pageKey === 'all') && (p.themeCode == null || p.themeCode === theme)).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
