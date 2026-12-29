export const money = (v: number | null | undefined) =>
  v == null ? '' : `${Math.round(v).toLocaleString('vi-VN')}₫`;

export const discountPercent = (price: number, old?: number | null) =>
  old && old > price ? Math.round(((old - price) / old) * 100) : 0;

export const dateTime = (s?: string | null) => (s ? new Date(s.endsWith('Z') || s.includes('+') ? s : s + 'Z').toLocaleString('vi-VN') : '');

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const ORDER_STATUS: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  processing: 'Đang xử lý',
  shipping: 'Đang giao',
  delivered: 'Đã giao',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
  returned: 'Trả lại',
};

export const SHIPMENT_STATUS: Record<string, string> = {
  preparing: 'Đang chuẩn bị',
  picked: 'Đã lấy hàng',
  in_transit: 'Đang vận chuyển',
  delivered: 'Đã giao',
  failed: 'Giao thất bại',
  returned: 'Hoàn về',
};

export const CDT_STATUS: Record<string, string> = {
  none: 'Chưa gửi',
  pending: 'Đang gửi',
  synced: 'Đã vào CDT',
  failed: 'Gửi lỗi',
};

export const lines = (s?: string | null) => (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

/** Ảnh mã VietQR (dịch vụ img.vietqr.io) theo tài khoản nhận tiền khai trong Cấu hình chung. */
export const vietQrUrl = (bin?: string | null, account?: string | null, name?: string | null, amount?: number, info?: string) =>
  bin && account
    ? `https://img.vietqr.io/image/${bin}-${account}-compact2.png?amount=${Math.round(amount ?? 0)}&addInfo=${encodeURIComponent(info ?? '')}&accountName=${encodeURIComponent(name ?? '')}`
    : null;
