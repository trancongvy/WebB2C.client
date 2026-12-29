import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { api, tokens } from '../api';
import { Modal } from '../components';
import { Toasts } from '../layout';
import { PANEL_PAGES, PANEL_POSITIONS, PANEL_TYPES, PanelView } from '../panels';
import { themeVars, useSite } from '../site';
import { toast } from '../store';
import type { Category, MenuItem, Panel, Theme } from '../types';
import { CDT_STATUS, dateTime, money, ORDER_STATUS } from '../utils';
import { BlockForm, LinkSuggestions } from './blocks';
import { CrudPage, RecordForm, type Field } from './crud';

type Row = Record<string, unknown> & { id: number };
const adminUser = () => {
  try {
    const t = tokens.admin();
    if (!t) return null;
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    if (p.exp * 1000 < Date.now()) return null;
    return { name: p['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] as string, role: p['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] as string };
  } catch {
    return null;
  }
};

// ================================================================ Khung quản trị
const NAV: [string, string, string, boolean?][] = [
  ['/admin', '📊', 'Tổng quan'],
  ['/admin/theme', '🎨', 'Giao diện'],
  ['/admin/thiet-ke', '🖌️', 'Thiết kế trang'],
  ['/admin/don-hang', '🧾', 'Đơn hàng'],
  ['/admin/yeu-cau', '📨', 'Yêu cầu khách hàng'],
  ['/admin/giao-hang', '🚚', 'Giao hàng'],
  ['/admin/khach-hang', '👥', 'Khách hàng'],
  ['/admin/san-pham', '📦', 'Sản phẩm'],
  ['/admin/danh-muc', '🗂️', 'Danh mục'],
  ['/admin/thuong-hieu', '🏷️', 'Thương hiệu'],
  ['/admin/voucher', '🎟️', 'Mã giảm giá'],
  ['/admin/build-pc', '🛠️', 'Ô Build PC'],
  ['/admin/menu', '☰', 'Menu'],
  ['/admin/panel', '🧱', 'Panel trang'],
  ['/admin/bai-viet', '📰', 'Bài viết / Trang'],
  ['/admin/cau-hinh', '⚙️', 'Cấu hình chung'],
  ['/admin/cdtengine', '🔗', 'CDTEngine (MT35)', true],
  ['/admin/tai-khoan', '🔐', 'Tài khoản quản trị', true],
];

export function AdminLayout() {
  const u = adminUser();
  const nav = useNavigate();
  if (!u) return <Navigate to="/admin/login" replace />;
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/admin" className="admin-logo">
          ⚙️ Quản trị
        </Link>
        {NAV.filter((n) => !n[3] || u.role === 'admin').map(([to, ic, label]) => (
          <NavLink key={to} to={to} end={to === '/admin'}>
            <span>{ic}</span> {label}
          </NavLink>
        ))}
        <div className="admin-user">
          <div>
            👤 {u.name} <small>({u.role})</small>
          </div>
          <a href="/" target="_blank">
            Xem website ↗
          </a>
          <button
            className="link"
            onClick={() => {
              tokens.setAdmin(null);
              nav('/admin/login');
            }}
          >
            Đăng xuất
          </button>
        </div>
      </aside>
      <section className="admin-main">
        <Outlet />
      </section>
      <Toasts />
    </div>
  );
}

export function AdminLogin() {
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const nav = useNavigate();
  return (
    <div className="admin-login">
      <form
        className="box form"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const r = await api.post<{ token: string }>('/api/admin/login', f);
            tokens.setAdmin(r.token);
            nav('/admin');
          } catch (er) {
            setErr((er as Error).message);
          }
        }}
      >
        <h2>Đăng nhập quản trị</h2>
        <label>
          Tên đăng nhập
          <input autoFocus value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} />
        </label>
        <label>
          Mật khẩu
          <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </label>
        {err && <div className="err">{err}</div>}
        <button className="btn primary block">Đăng nhập</button>
      </form>
    </div>
  );
}

// ================================================================ Tổng quan
interface Dash {
  products: number;
  activeProducts: number;
  lowStock: number;
  customers: number;
  newLeads: number;
  ordersToday: number;
  revenueToday: number;
  byStatus: { status: string; count: number; total: number }[];
  byCdt: { status: string; count: number }[];
  recent: { id: number; code: string; customerName: string; total: number; status: string; cdtSyncStatus: string; createdAt: string }[];
}
export function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => {
    api.get<Dash>('/api/admin/dashboard').then(setD);
  }, []);
  if (!d) return null;
  return (
    <div>
      <h2>Tổng quan</h2>
      <div className="stats">
        <div className="stat"><small>Đơn hôm nay</small><b>{d.ordersToday}</b></div>
        <div className="stat"><small>Doanh thu hôm nay</small><b>{money(d.revenueToday)}</b></div>
        <div className="stat"><small>Sản phẩm đang bán</small><b>{d.activeProducts}/{d.products}</b></div>
        <div className="stat"><small>Sắp hết hàng (≤5)</small><b>{d.lowStock}</b></div>
        <div className="stat"><small>Yêu cầu mới</small><b><Link to="/admin/yeu-cau">{d.newLeads}</Link></b></div>
        <div className="stat"><small>Khách hàng</small><b>{d.customers}</b></div>
      </div>
      <div className="grid-2">
        <div className="box">
          <h3>Đơn theo trạng thái</h3>
          <table className="table">
            <tbody>
              {d.byStatus.map((s) => (
                <tr key={s.status}>
                  <td><Link to={`/admin/don-hang?status=${s.status}`}>{ORDER_STATUS[s.status] ?? s.status}</Link></td>
                  <td>{s.count}</td>
                  <td>{money(s.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>Đồng bộ CDTEngine</h3>
          <table className="table">
            <tbody>
              {d.byCdt.map((s) => (
                <tr key={s.status}>
                  <td><Link to={`/admin/don-hang?cdt=${s.status}`}>{CDT_STATUS[s.status] ?? s.status}</Link></td>
                  <td>{s.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="box">
          <h3>Đơn mới nhất</h3>
          <table className="table">
            <tbody>
              {d.recent.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/admin/don-hang/${o.id}`}>{o.code}</Link></td>
                  <td>{o.customerName}</td>
                  <td>{money(o.total)}</td>
                  <td><span className={`status st-${o.status}`}>{ORDER_STATUS[o.status]}</span></td>
                  <td><small>{dateTime(o.createdAt)}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ================================================================ Danh mục, thương hiệu, ô Build PC
function useCategories() {
  const [cats, setCats] = useState<Category[]>([]);
  useEffect(() => {
    api.get<Category[]>('/api/admin/categories').then(setCats);
  }, []);
  return cats;
}
const catOptions = (cats: Category[], withEmpty = true) => {
  const out: { value: number | null; label: string }[] = withEmpty ? [{ value: null, label: '— (gốc) —' }] : [];
  const walk = (pid: number | null, depth: number) =>
    cats
      .filter((c) => c.parentId === pid)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .forEach((c) => {
        out.push({ value: c.id, label: `${'　'.repeat(depth)}${c.icon ?? ''} ${c.name}` });
        walk(c.id, depth + 1);
      });
  walk(null, 0);
  return out;
};

export function CategoriesAdmin() {
  const cats = useCategories();
  return (
    <CrudPage<Row>
      title="Danh mục"
      endpoint="/api/admin/categories"
      defaults={{ name: '', slug: '', icon: '📦', parentId: null, sortOrder: 0, isActive: true, isFeatured: false }}
      fields={[
        { key: 'name', label: 'Tên', required: true },
        { key: 'slug', label: 'Slug (bỏ trống tự sinh)' },
        { key: 'parentId', label: 'Danh mục cha', type: 'select', options: catOptions(cats) },
        { key: 'icon', label: 'Icon (emoji/URL)' },
        { key: 'sortOrder', label: 'Thứ tự', type: 'number' },
        { key: 'isActive', label: 'Hiển thị', type: 'checkbox' },
        { key: 'isFeatured', label: 'Danh mục nổi bật', type: 'checkbox' },
        { key: 'bannerUrl', label: 'Banner', type: 'image', hideInList: true },
        { key: 'description', label: 'Mô tả SEO (HTML)', type: 'html' },
      ]}
    />
  );
}

export function BrandsAdmin() {
  return (
    <CrudPage<Row>
      title="Thương hiệu"
      endpoint="/api/admin/brands"
      defaults={{ name: '', slug: '', sortOrder: 0 }}
      fields={[
        { key: 'name', label: 'Tên', required: true },
        { key: 'slug', label: 'Slug' },
        { key: 'logoUrl', label: 'Logo', type: 'image' },
        { key: 'sortOrder', label: 'Thứ tự', type: 'number' },
      ]}
    />
  );
}

export function BuildSlotsAdmin() {
  const cats = useCategories();
  return (
    <CrudPage<Row>
      title="Ô Build PC"
      endpoint="/api/admin/buildpc-slots"
      defaults={{ name: '', categoryId: cats[0]?.id ?? 0, sortOrder: 0, required: false, allowQuantity: true, icon: '🧩' }}
      fields={[
        { key: 'name', label: 'Tên ô linh kiện', required: true },
        { key: 'categoryId', label: 'Lấy sản phẩm từ danh mục', type: 'select', options: catOptions(cats, false) },
        { key: 'icon', label: 'Icon' },
        { key: 'sortOrder', label: 'Thứ tự', type: 'number' },
        { key: 'required', label: 'Bắt buộc', type: 'checkbox' },
        { key: 'allowQuantity', label: 'Cho chọn số lượng', type: 'checkbox' },
        { key: 'matchAttributes', label: 'Thông số phải tương thích', help: 'Tên thông số cách nhau dấu phẩy, ví dụ: Socket,Loại RAM. Popup chọn sẽ lọc theo giá trị của linh kiện đã chọn ở ô khác.', wide: true },
      ]}
    />
  );
}

// ================================================================ Menu
export function MenusAdmin() {
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [loc, setLoc] = useState('');
  useEffect(() => {
    api.get<MenuItem[]>('/api/admin/menus').then(setMenus);
  }, []);
  const label = (r: Row) => {
    const m = r as unknown as MenuItem;
    const parent = menus.find((x) => x.id === m.parentId);
    return parent ? `${parent.label} › ${m.label}` : m.label;
  };
  return (
    <CrudPage<Row>
      title="Menu"
      endpoint="/api/admin/menus"
      filter={(rows) => (loc ? rows.filter((r) => r.location === loc) : rows)}
      toolbar={() => (
        <select value={loc} onChange={(e) => setLoc(e.target.value)}>
          <option value="">Mọi vị trí</option>
          <option value="topbar">Thanh trên cùng</option>
          <option value="main">Menu chính</option>
          <option value="footer">Footer</option>
        </select>
      )}
      defaults={{ location: loc || 'main', parentId: null, label: '', url: '/', sortOrder: 0, isActive: true, openNewTab: false }}
      fields={[
        { key: 'label', label: 'Nhãn', required: true, render: label },
        { key: 'location', label: 'Vị trí', type: 'select', options: [{ value: 'topbar', label: 'Thanh trên cùng' }, { value: 'main', label: 'Menu chính' }, { value: 'footer', label: 'Footer (cột = mục cha)' }] },
        { key: 'parentId', label: 'Mục cha', type: 'select', options: (r) => [{ value: null, label: '— (gốc) —' }, ...menus.filter((m) => m.location === r.location && m.parentId === null && m.id !== r.id).map((m) => ({ value: m.id, label: m.label }))] },
        { key: 'url', label: 'Đường dẫn', help: 'Ví dụ /danh-muc/vga, /buildpc, /trang/gioi-thieu, /bai-viet/tin-tuc, tel:1900..., https://...' },
        { key: 'icon', label: 'Icon' },
        { key: 'sortOrder', label: 'Thứ tự', type: 'number' },
        { key: 'isActive', label: 'Hiển thị', type: 'checkbox' },
        { key: 'openNewTab', label: 'Mở tab mới', type: 'checkbox' },
      ]}
    />
  );
}

// ================================================================ Panel
export function PanelsAdmin() {
  const [page, setPage] = useState('home');
  const [preview, setPreview] = useState<Panel | null>(null);
  const { site } = useSite();
  const [sp, setSp] = useSearchParams();
  const [themes, setThemes] = useState<Theme[]>([]);
  useEffect(() => {
    api.get<{ themes: Theme[] }>('/api/admin/themes').then((r) => setThemes(r.themes)).catch(() => {});
  }, []);
  const theme = sp.get('theme') ?? site?.theme.code ?? '';
  const fields: Field<Row>[] = [
    { key: 'pageKey', label: 'Trang', type: 'select', options: Object.entries(PANEL_PAGES).map(([value, label]) => ({ value, label })) },
    { key: 'position', label: 'Vị trí', type: 'select', options: Object.entries(PANEL_POSITIONS).map(([value, label]) => ({ value, label })) },
    { key: 'type', label: 'Loại panel', type: 'select', options: Object.entries(PANEL_TYPES).map(([value, t]) => ({ value, label: t.label })) },
    { key: 'title', label: 'Tiêu đề', hideInForm: true },
    { key: 'themeCode', label: 'Dùng cho giao diện', type: 'select', options: [{ value: null, label: 'Mọi giao diện' }, ...themes.map((t) => ({ value: t.code, label: t.name }))] },
    { key: 'sortOrder', label: 'Thứ tự', type: 'number' },
    { key: 'isActive', label: 'Hiển thị', type: 'checkbox' },
  ];
  return (
    <div>
      <LinkSuggestions />
      <p className="muted">
        Muốn kéo thả và xem trước ngay khi sửa thì dùng <Link to={`/admin/thiet-ke?theme=${theme}`}>Thiết kế trang</Link>.
      </p>
      <div className="tabs">
        {Object.entries(PANEL_PAGES).map(([k, l]) => (
          <button key={k} className={page === k ? 'on' : ''} onClick={() => setPage(k)}>
            {l}
          </button>
        ))}
      </div>
      <CrudPage<Row>
        title="Panel trang"
        endpoint="/api/admin/panels"
        fields={fields}
        filter={(rows) => rows.filter((r) => r.pageKey === page && (r.themeCode == null || r.themeCode === theme))}
        toolbar={() => (
          <select aria-label="Giao diện" value={theme} onChange={(e) => setSp({ theme: e.target.value })}>
            {themes.map((t) => (
              <option key={t.id} value={t.code}>
                {t.isActive ? '● ' : ''}
                {t.name}
              </option>
            ))}
          </select>
        )}
        defaults={{ pageKey: page, themeCode: page === 'home' ? theme : null, position: 'main', type: 'productGrid', title: 'Khối sản phẩm', sortOrder: 100, isActive: true, configJson: JSON.stringify(PANEL_TYPES.productGrid.template, null, 2) }}
        rowActions={(r) => (
          <>
            <button className="link" onClick={() => setPreview(r as unknown as Panel)}>
              Xem
            </button>{' '}
          </>
        )}
        formExtra={(r, set) => (
          <div className="span-2">
          <BlockForm key={`${r.id}-${r.type}`} panel={r as unknown as Panel} onChange={(p) => set(p as unknown as Row)} />
          <details className="dz-more">
            <summary>Cấu hình dạng JSON (nâng cao)</summary>
            <textarea className="mono" rows={10} aria-label="Cấu hình JSON" value={String(r.configJson ?? '')} onChange={(e) => set({ ...r, configJson: e.target.value })} />
          </details>
          <div className="row-end">
            <button type="button" className="btn small" onClick={() => set({ ...r, configJson: JSON.stringify(PANEL_TYPES[String(r.type)]?.template ?? {}, null, 2) })}>
              Nạp cấu hình mẫu cho loại "{String(r.type)}"
            </button>
            <button
              type="button"
              className="btn small"
              onClick={() => {
                try {
                  set({ ...r, configJson: JSON.stringify(JSON.parse(String(r.configJson)), null, 2) });
                } catch (e) {
                  toast('JSON lỗi: ' + (e as Error).message, 'err');
                }
              }}
            >
              Định dạng / kiểm tra JSON
            </button>
            <button type="button" className="btn small" onClick={() => setPreview(r as unknown as Panel)}>
              Xem trước
            </button>
          </div>
          </div>
        )}
      />
      {preview && (
        <Modal title={`Xem trước: ${preview.title ?? preview.type}`} onClose={() => setPreview(null)} wide>
          <div className="preview-wrap shop" style={themeVars(themes.find((t) => t.code === (preview.themeCode ?? theme)) ?? site!.theme)}>
            <PanelView p={preview} />
          </div>
        </Modal>
      )}
    </div>
  );
}

// ================================================================ Bài viết
export function ArticlesAdmin() {
  return (
    <CrudPage<Row>
      title="Bài viết / Trang"
      endpoint="/api/admin/articles"
      defaults={{ type: 'tin-tuc', title: '', slug: '', isPublished: true, publishedAt: new Date().toISOString() }}
      rowActions={(r) => (
        <>
          <Link className="link" to={`/admin/thiet-ke?page=bv-${r.id}`}>
            Thêm khối
          </Link>{' '}
        </>
      )}
      fields={[
        { key: 'title', label: 'Tiêu đề', required: true, wide: true },
        {
          key: 'type',
          label: 'Loại',
          type: 'select',
          options: [
            { value: 'tin-tuc', label: 'Tin tức' },
            { value: 'khuyen-mai', label: 'Khuyến mãi' },
            { value: 'chinh-sach', label: 'Chính sách' },
            { value: 'trang', label: 'Trang tĩnh (/trang/slug)' },
          ],
        },
        { key: 'slug', label: 'Slug', render: (r) => <a href={r.type === 'trang' ? `/trang/${r.slug}` : `/tin/${r.slug}`} target="_blank">{String(r.slug)}</a> },
        { key: 'thumbnail', label: 'Ảnh đại diện', type: 'image', hideInList: true },
        { key: 'isPublished', label: 'Xuất bản', type: 'checkbox' },
        { key: 'publishedAt', label: 'Ngày đăng', type: 'datetime', hideInList: true },
        { key: 'summary', label: 'Tóm tắt', type: 'textarea' },
        { key: 'content', label: 'Nội dung (HTML hoặc thư mục HTML)', type: 'html' },
      ]}
    />
  );
}

// ================================================================ Cấu hình chung
const SETTING_FIELDS: Field<Row>[] = [
  { key: 'siteName', label: 'Tên website' },
  { key: 'slogan', label: 'Khẩu hiệu' },
  { key: 'hotline', label: 'Hotline mua hàng' },
  { key: 'hotlineWarranty', label: 'Hotline bảo hành' },
  { key: 'email', label: 'Email' },
  { key: 'workingHours', label: 'Giờ làm việc' },
  { key: 'address', label: 'Địa chỉ', wide: true },
  { key: 'companyInfo', label: 'Thông tin công ty (footer)', wide: true },
  { key: 'facebookUrl', label: 'Facebook' },
  { key: 'zaloUrl', label: 'Zalo' },
  { key: 'youtubeUrl', label: 'YouTube' },
  { key: 'shippingFee', label: 'Phí vận chuyển (đ)' },
  { key: 'freeShipThreshold', label: 'Miễn phí ship từ (đ)' },
  { key: 'bankBin', label: 'Mã BIN ngân hàng (VietQR)', help: 'Ví dụ Vietcombank 970436, Techcombank 970407' },
  { key: 'bankAccount', label: 'Số tài khoản nhận tiền' },
  { key: 'bankAccountName', label: 'Tên chủ tài khoản' },
];
export function SettingsAdmin() {
  const [s, setS] = useState<Row | null>(null);
  const { reload } = useSite();
  useEffect(() => {
    api.get<Record<string, string>>('/api/admin/settings').then((x) => setS({ id: 0, ...x }));
  }, []);
  if (!s) return null;
  return (
    <div>
      <h2>Cấu hình chung</h2>
      <div className="box">
        <RecordForm fields={SETTING_FIELDS} row={s} onChange={setS} />
        <button
          className="btn primary"
          onClick={async () => {
            const { id: _, ...values } = s;
            void _;
            await api.put('/api/admin/settings', Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v == null ? null : String(v)])));
            toast('Đã lưu cấu hình');
            reload();
          }}
        >
          Lưu cấu hình
        </button>
      </div>
    </div>
  );
}

// ================================================================ Tài khoản quản trị, khách hàng
export function UsersAdmin() {
  return (
    <CrudPage<Row>
      title="Tài khoản quản trị"
      endpoint="/api/admin/users"
      defaults={{ username: '', fullName: '', role: 'staff', isActive: true, password: '' }}
      fields={[
        { key: 'username', label: 'Tên đăng nhập', required: true },
        { key: 'fullName', label: 'Họ tên' },
        { key: 'role', label: 'Vai trò', type: 'select', options: [{ value: 'admin', label: 'Admin (toàn quyền, cấu hình CDTEngine)' }, { value: 'staff', label: 'Nhân viên (đơn hàng, nội dung)' }] },
        { key: 'isActive', label: 'Hoạt động', type: 'checkbox' },
        { key: 'password', label: 'Mật khẩu mới', help: 'Bỏ trống khi sửa nếu không đổi mật khẩu', hideInList: true },
      ]}
    />
  );
}

export function CustomersAdmin() {
  const [rows, setRows] = useState<{ id: number; fullName: string; phone: string; email?: string; address?: string; createdAt: string; orders: number; total: number }[]>([]);
  const [subs, setSubs] = useState<{ id: number; email: string; createdAt: string }[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    api.get<typeof rows>(`/api/admin/customers?q=${encodeURIComponent(q)}`).then(setRows);
  }, [q]);
  useEffect(() => {
    api.get<typeof subs>('/api/admin/subscribers').then(setSubs);
  }, []);
  return (
    <div>
      <div className="admin-head">
        <h2>Khách hàng</h2>
        <input placeholder="Tìm tên, SĐT…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="box">
        <table className="table">
          <thead>
            <tr>
              <th>Họ tên</th>
              <th>SĐT</th>
              <th>Email</th>
              <th>Địa chỉ</th>
              <th>Số đơn</th>
              <th>Tổng mua</th>
              <th>Ngày tạo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>{c.fullName}</td>
                <td>{c.phone ? <Link to={`/admin/don-hang?q=${c.phone}`}>{c.phone}</Link> : <span className="muted">chưa có</span>}</td>
                <td>{c.email}</td>
                <td>{c.address}</td>
                <td>{c.orders}</td>
                <td>{money(c.total)}</td>
                <td>{dateTime(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Email đăng ký nhận tin ({subs.length})</h3>
      <div className="box">{subs.map((s) => s.email).join(', ') || <span className="muted">Chưa có</span>}</div>
    </div>
  );
}
