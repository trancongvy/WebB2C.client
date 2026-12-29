// Lớp gọi API .NET. Token khách và token quản trị lưu riêng để đăng nhập admin không ảnh hưởng phiên mua hàng.
const CUSTOMER_KEY = 'wb2c.customerToken';
const ADMIN_KEY = 'wb2c.adminToken';

export const tokens = {
  customer: () => localStorage.getItem(CUSTOMER_KEY),
  admin: () => localStorage.getItem(ADMIN_KEY),
  setCustomer: (t: string | null) => (t ? localStorage.setItem(CUSTOMER_KEY, t) : localStorage.removeItem(CUSTOMER_KEY)),
  setAdmin: (t: string | null) => (t ? localStorage.setItem(ADMIN_KEY, t) : localStorage.removeItem(ADMIN_KEY)),
};

/**
 * Xem thử theme: mã theme nằm trong window.name nên chỉ có tác dụng ở đúng thẻ/iframe đó, không lẫn sang trang quản trị.
 * Mở bằng /?xem-theme=ma-theme; /?xem-theme= để thoát. Máy chủ chỉ chấp nhận khi kèm token quản trị.
 */
const NAME_PREFIX = 'xem-theme:';
const wanted = new URLSearchParams(location.search).get('xem-theme');
if (wanted !== null) window.name = wanted ? NAME_PREFIX + wanted : '';
export const previewTheme = window.name.startsWith(NAME_PREFIX) ? window.name.slice(NAME_PREFIX.length) : '';
export function exitPreview() {
  window.name = '';
  location.href = '/';
}

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(method: string, url: string, body?: unknown, admin = url.startsWith('/api/admin')): Promise<T> {
  const headers: Record<string, string> = {};
  const token = admin ? tokens.admin() : tokens.customer();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (previewTheme && !admin) {
    headers['X-Preview-Theme'] = previewTheme;
    headers['X-Preview-Token'] = tokens.admin() ?? '';
  }
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(url, { method, headers, body: payload });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    if (res.status === 401 && admin && !url.endsWith('/login')) {
      tokens.setAdmin(null);
      if (!location.pathname.startsWith('/admin/login')) location.href = '/admin/login';
    }
    const msg =
      (data && typeof data === 'object' ? ('message' in data ? String((data as { message: unknown }).message) : 'title' in data ? String((data as { title: unknown }).title) : '') : '') ||
      (res.status === 403 ? 'Bạn không có quyền thực hiện thao tác này.' : `Lỗi ${res.status}`);
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body ?? {}),
  del: <T>(url: string) => request<T>('DELETE', url),
  upload: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ url: string }>('POST', '/api/admin/upload', fd);
  },
};

export function qs(params: Record<string, string | number | undefined | null | (string | number)[]>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) v.forEach((x) => u.append(k, String(x)));
    else u.set(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}
