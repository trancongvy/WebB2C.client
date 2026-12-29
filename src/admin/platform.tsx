import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '../api';
import { useSite } from '../site';
import { toast } from '../store';
import type { Theme } from '../types';
import { dateTime, money } from '../utils';
import { CrudPage, type Field } from './crud';

type Row = Record<string, unknown> & { id: number };
const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

// ================================================================ Kho giao diện
interface ThemeList {
  themes: Theme[];
  presets: string[];
  industries: { code: string; icon: string; label: string }[];
  demoOn: boolean;
}

const FONTS = ['Inter', 'Roboto', 'Be Vietnam Pro', 'Montserrat', 'Nunito', 'Quicksand', 'Open Sans', 'Lexend', 'Manrope', 'Lora', 'Playfair Display', 'Cormorant Garamond', 'Oswald'];

/** fields: cột của Theme; options: khóa trong optionsJson (xem ThemeOptions). Thêm tùy chọn mới thì khai ở đây và dùng trong site.tsx / themes.css. */
export const themeGroups = (t: Theme): { title: string; fields: Field[]; options: Field[] }[] => {
  const fonts = opts(Object.fromEntries([...new Set([...FONTS, t.fontFamily, t.headingFont])].map((f) => [f, f])));
  const color = (key: string, label: string): Field => ({ key, label, type: 'color' });
  return [
    {
      title: 'Đầu trang',
      fields: [
        { key: 'logoUrl', label: 'Logo', type: 'image', wide: true },
        { key: 'headerLayout', label: 'Kiểu đầu trang', type: 'select', options: opts({ market: 'Sàn/siêu thị: nút danh mục + ô tìm lớn', classic: 'Cổ điển: ô tìm + menu ngang', inline: 'Gọn một hàng', center: 'Logo giữa, menu dưới', split: 'Logo giữa, menu hai bên', overlay: 'Trong suốt đè lên banner' }) },
        color('headerBg', 'Nền đầu trang'),
        color('headerText', 'Chữ đầu trang'),
        color('navBg', 'Nền menu ngang'),
        color('navText', 'Chữ menu ngang'),
        color('topbarBg', 'Nền thanh trên cùng'),
        color('topbarText', 'Chữ thanh trên cùng'),
      ],
      options: [
        { key: 'logoHeight', label: 'Chiều cao logo (px)', type: 'number' },
        { key: 'menuSource', label: 'Menu ngang gồm', type: 'select', options: opts({ '': 'Danh mục và menu chính', categories: 'Chỉ danh mục', menus: 'Chỉ menu chính' }) },
        { key: 'menuMax', label: 'Số danh mục tối đa', type: 'number' },
        { key: 'searchPlaceholder', label: 'Chữ gợi ý ô tìm kiếm' },
        { key: 'topbarText', label: 'Chữ ở thanh trên cùng', help: 'Bỏ trống thì hiện khẩu hiệu.' },
        { key: 'ctaLabel', label: 'Nút kêu gọi (bỏ trống = không có)' },
        { key: 'ctaLink', label: 'Nút dẫn tới', type: 'link' },
        { key: 'sticky', label: 'Giữ đầu trang khi cuộn', type: 'checkbox' },
        { key: 'hideTopbar', label: 'Ẩn thanh trên cùng', type: 'checkbox' },
        { key: 'hideHotline', label: 'Ẩn hotline trên đầu trang', type: 'checkbox' },
      ],
    },
    {
      title: 'Màu sắc',
      fields: [color('primaryColor', 'Màu chủ đạo'), color('secondaryColor', 'Màu phụ'), color('priceColor', 'Màu giá'), color('bodyBg', 'Nền trang'), color('textColor', 'Màu chữ'), color('footerBg', 'Nền chân trang'), color('footerText', 'Chữ chân trang')],
      options: [color('linkColor', 'Màu liên kết'), color('surfaceColor', 'Nền khối'), color('cardColor', 'Nền thẻ sản phẩm'), color('borderColor', 'Màu viền'), color('saleColor', 'Nhãn giảm giá')],
    },
    {
      title: 'Chữ và nút',
      fields: [
        { key: 'fontFamily', label: 'Font chữ', type: 'select', options: fonts },
        { key: 'headingFont', label: 'Font tiêu đề', type: 'select', options: fonts },
        { key: 'headingStyle', label: 'Kiểu tiêu đề khối', type: 'select', options: opts({ left: 'Trái', upper: 'In hoa', center: 'Giữa', line: 'Kẻ hai bên', tab: 'Thẻ màu', bar: 'Gạch dưới', ribbon: 'Dải bo tròn', editorial: 'Chữ lớn tạp chí' }) },
        { key: 'buttonStyle', label: 'Kiểu nút', type: 'select', options: opts({ square: 'Vuông', rounded: 'Bo nhẹ', pill: 'Bo tròn' }) },
      ],
      options: [
        { key: 'fontSize', label: 'Cỡ chữ nội dung (px, mặc định 14)', type: 'number' },
        { key: 'headingScale', label: 'Cỡ tiêu đề khối (%, mặc định 100)', type: 'number' },
        { key: 'headingWeight', label: 'Độ đậm tiêu đề', type: 'select', options: opts({ '': 'Mặc định', '400': 'Thường', '600': 'Vừa', '700': 'Đậm' }) },
      ],
    },
    {
      title: 'Bố cục và khoảng cách',
      fields: [
        { key: 'heroLayout', label: 'Kiểu banner đầu trang', type: 'select', options: opts({ menu: 'Danh mục dọc + banner + banner phụ', side: 'Banner + banner phụ', full: 'Tràn màn hình', split: 'Chia đôi chữ và hình', search: 'Ô tìm kiếm lớn', editorial: 'Tạp chí, chữ lớn' }) },
        { key: 'categoryStyle', label: 'Kiểu ô danh mục', type: 'select', options: opts({ circle: 'Tròn', tile: 'Ô vuông', photo: 'Ảnh lớn', chip: 'Nhãn ngang' }) },
        { key: 'containerWidth', label: 'Bề rộng nội dung (px)', type: 'number' },
        { key: 'borderRadius', label: 'Bo góc (px)', type: 'number' },
      ],
      options: [
        { key: 'sectionGap', label: 'Khoảng cách giữa các khối (px)', type: 'number' },
        { key: 'filterSide', label: 'Cột lọc ở trang danh mục', type: 'select', options: opts({ '': 'Bên trái', right: 'Bên phải', hide: 'Ẩn cột' }) },
        { key: 'productSide', label: 'Cột bên ở trang sản phẩm', type: 'select', options: opts({ '': 'Bên phải', left: 'Bên trái', hide: 'Ẩn cột' }) },
        { key: 'articleSide', label: 'Cột bên ở bài viết', type: 'select', options: opts({ '': 'Bên phải', left: 'Bên trái', hide: 'Ẩn cột' }) },
        { key: 'floatSide', label: 'Nút liên hệ nổi', type: 'select', options: opts({ '': 'Góc phải', left: 'Góc trái', hide: 'Ẩn' }) },
        { key: 'hideRelated', label: 'Ẩn sản phẩm tương tự', type: 'checkbox' },
      ],
    },
    {
      title: 'Thẻ sản phẩm',
      fields: [
        { key: 'cardStyle', label: 'Kiểu thẻ sản phẩm', type: 'select', options: opts({ bordered: 'Có viền', minimal: 'Tối giản', shadow: 'Đổ bóng', button: 'Có nút mua', travel: 'Tour / phòng' }) },
        { key: 'columns', label: 'Số cột sản phẩm (2-6)', type: 'number' },
        { key: 'imageRatio', label: 'Tỉ lệ ảnh sản phẩm', type: 'select', options: opts({ '1/1': 'Vuông 1:1', '3/4': 'Đứng 3:4', '4/5': 'Đứng 4:5', '4/3': 'Ngang 4:3', '16/10': 'Ngang 16:10', '2/3': 'Đứng 2:3', ...{ [t.imageRatio]: t.imageRatio } }) },
      ],
      options: [
        { key: 'mobileCols', label: 'Số cột trên điện thoại', type: 'number' },
        { key: 'cardGap', label: 'Khoảng cách giữa các thẻ (px)', type: 'number' },
        { key: 'imageFit', label: 'Cách đặt ảnh', type: 'select', options: opts({ '': 'Mặc định', cover: 'Cắt cho đầy ô', contain: 'Hiện trọn ảnh' }) },
        { key: 'cardAlign', label: 'Canh chữ', type: 'select', options: opts({ '': 'Trái', center: 'Giữa' }) },
        { key: 'nameLines', label: 'Số dòng tên sản phẩm', type: 'number' },
        { key: 'hideFacts', label: 'Ẩn dòng thông số', type: 'checkbox' },
        { key: 'hideStock', label: 'Ẩn tình trạng hàng', type: 'checkbox' },
        { key: 'hideOff', label: 'Ẩn nhãn giảm giá', type: 'checkbox' },
      ],
    },
    { title: 'Tên và CSS riêng', fields: [
        { key: 'name', label: 'Tên giao diện', required: true, wide: true },
        { key: 'customCss', label: 'CSS tùy biến', type: 'textarea' },
    ], options: [] },
  ];
};

/** Ảnh chụp của giao diện gốc; bản tự nhân bản chưa có ảnh thì vẽ phác theo màu. */
function Thumb({ t }: { t: Theme }) {
  const [failed, setFailed] = useState(false);
  if (!failed && !t.code.startsWith('rieng-')) return <img src={`/themes/${t.code}.webp`} alt="" loading="lazy" onError={() => setFailed(true)} />;
  return (
    <div className="tg-sketch" style={{ background: t.bodyBg }}>
      <i style={{ background: t.headerBg, borderBottom: `6px solid ${t.navBg}` }} />
      <i style={{ background: t.primaryColor }} />
      <div>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={{ background: t.secondaryColor, borderRadius: t.borderRadius / 2 }} />
        ))}
      </div>
    </div>
  );
}

export const DEVICE_WIDTHS = { 'Máy tính': 1366, 'Máy tính bảng': 820, 'Điện thoại': 390 } as const;

function PreviewModal({ t, onClose, onApply }: { t: Theme; onClose: () => void; onApply: () => void }) {
  const [device, setDevice] = useState<keyof typeof DEVICE_WIDTHS>('Máy tính');
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 1000, h: 600 });
  useEffect(() => {
    if (!box) return;
    const ro = new ResizeObserver(() => setSize({ w: box.clientWidth, h: box.clientHeight }));
    ro.observe(box);
    return () => ro.disconnect();
  }, [box]);
  const width = DEVICE_WIDTHS[device];
  const scale = Math.min(1, size.w / width);
  return (
    <div className="tp-full" role="dialog" aria-label={`Xem thử ${t.name}`}>
      <div className="tp-bar">
        <b>{t.name}</b>
        <div className="tabs">
          {(Object.keys(DEVICE_WIDTHS) as (keyof typeof DEVICE_WIDTHS)[]).map((d) => (
            <button key={d} className={d === device ? 'on' : ''} onClick={() => setDevice(d)}>
              {d}
            </button>
          ))}
        </div>
        <div className="row-end">
          <a className="btn" href={`/?xem-theme=${t.code}`} target="_blank" rel="noopener">
            Mở thẻ mới
          </a>
          {!t.isActive && (
            <button className="btn primary" onClick={onApply}>
              Áp dụng
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
      <div className="tp-stage" ref={setBox}>
        <iframe title={`Xem thử ${t.name}`} src={`/?xem-theme=${t.code}`} style={{ width, height: size.h / scale, transform: `scale(${scale})`, marginLeft: Math.max(0, (size.w - width * scale) / 2) }} />
      </div>
    </div>
  );
}

export function ThemesAdmin() {
  const { reload } = useSite();
  const [d, setD] = useState<ThemeList | null>(null);
  const [industry, setIndustry] = useState('');
  const [q, setQ] = useState('');
  const [view, setView] = useState<Theme | null>(null);
  const load = () => api.get<ThemeList>('/api/admin/themes').then(setD).catch((e) => toast((e as Error).message, 'err'));
  useEffect(() => {
    load();
  }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast(ok);
      await load();
      reload();
      return true;
    } catch (e) {
      toast((e as Error).message, 'err');
      return false;
    }
  };
  const label = useMemo(() => Object.fromEntries((d?.industries ?? []).map((i) => [i.code, `${i.icon} ${i.label}`])), [d]);
  if (!d) return null;
  const active = d.themes.find((t) => t.isActive);
  const shown = d.themes.filter((t) => (!industry || t.industry === industry) && (!q || `${t.name} ${t.referenceName ?? ''} ${label[t.industry] ?? ''}`.toLowerCase().includes(q.toLowerCase())));
  const apply = async (t: Theme) => {
    if (await run(() => api.post(`/api/admin/themes/${t.id}/activate`), `Đã áp dụng: ${t.name}`)) setView(null);
  };
  return (
    <div>
      <div className="admin-head">
        <h2>Giao diện ({d.themes.length})</h2>
        <div className="row-end">
          <input placeholder="Tìm theo tên, trang mẫu…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Ngành hàng" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="">Mọi ngành</option>
            {d.industries.map((i) => (
              <option key={i.code} value={i.code}>
                {i.icon} {i.label} ({d.themes.filter((t) => t.industry === i.code).length})
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="box tg-current">
        <div>
          Đang dùng: <b>{active?.name ?? '—'}</b>
        </div>
        <label className="check">
          <input type="checkbox" checked={d.demoOn} onChange={(e) => run(() => api.put('/api/admin/demo-mode', { on: e.target.checked }), e.target.checked ? 'Đã bật dữ liệu mẫu' : 'Đã tắt dữ liệu mẫu')} />
          <span>Hiện sản phẩm mẫu theo ngành của giao diện (tắt khi đã nhập hàng thật)</span>
        </label>
      </div>
      <div className="tg">
        {shown.map((t) => (
          <article key={t.id} className={`tg-card${t.isActive ? ' on' : ''}`}>
            <button className="tg-img" onClick={() => setView(t)} aria-label={`Xem thử ${t.name}`}>
              <Thumb t={t} />
              {t.isActive && <span>Đang dùng</span>}
            </button>
            <b>{t.name}</b>
            <small className="muted">
              {label[t.industry]}
              {t.referenceUrl && (
                <>
                  {' · '}
                  <a href={t.referenceUrl} target="_blank" rel="noreferrer">
                    Trang mẫu
                  </a>
                </>
              )}
            </small>
            <div className="tg-act">
              <button className="btn small" onClick={() => setView(t)}>
                Xem thử
              </button>
              {!t.isActive && (
                <button className="btn small primary" onClick={() => apply(t)}>
                  Áp dụng
                </button>
              )}
              <Link className="link" to={`/admin/thiet-ke?theme=${t.code}`}>
                Tùy chỉnh
              </Link>
              <button className="link" onClick={() => run(() => api.post(`/api/admin/themes/${t.id}/clone`), 'Đã nhân bản, bản sao nằm cuối danh sách')}>
                Nhân bản
              </button>
              {d.presets.includes(t.code) ? (
                <button className="link" onClick={() => confirm('Khôi phục màu sắc, bố cục và các khối trang chủ của giao diện này về bản gốc?') && run(() => api.post(`/api/admin/themes/${t.id}/reset`), 'Đã khôi phục bản gốc')}>
                  Khôi phục
                </button>
              ) : (
                !t.isActive && (
                  <button className="link danger" onClick={() => confirm(`Xóa giao diện "${t.name}"?`) && run(() => api.del(`/api/admin/themes/${t.id}`), 'Đã xóa')}>
                    Xóa
                  </button>
                )
              )}
            </div>
          </article>
        ))}
        {!shown.length && <div className="muted">Không có giao diện phù hợp.</div>}
      </div>
      {view && <PreviewModal t={view} onClose={() => setView(null)} onApply={() => apply(view)} />}
    </div>
  );
}

// ================================================================ Mã giảm giá
export function VouchersAdmin() {
  return (
    <CrudPage<Row>
      title="Mã giảm giá"
      endpoint="/api/admin/vouchers"
      defaults={{ code: '', title: '', type: 'percent', value: 10, maxDiscount: 0, minOrder: 0, quantity: 0, used: 0, isPublic: true, isActive: true }}
      fields={[
        { key: 'code', label: 'Mã', required: true, render: (r) => <><code>{String(r.code)}</code>{r.demoPack ? <small className="muted"> mẫu</small> : null}</> },
        { key: 'title', label: 'Tên hiển thị', required: true },
        { key: 'type', label: 'Loại giảm', type: 'select', options: opts({ percent: 'Theo %', amount: 'Số tiền', ship: 'Phí vận chuyển' }) },
        { key: 'value', label: 'Giá trị (% hoặc đ)', type: 'number', help: 'Loại phí vận chuyển: mức tối đa, 0 = miễn toàn bộ', render: (r) => (r.type === 'percent' ? `${r.value}%` : money(Number(r.value))) },
        { key: 'maxDiscount', label: 'Giảm tối đa (đ)', type: 'number', help: '0 = không giới hạn', hideInList: true },
        { key: 'minOrder', label: 'Đơn tối thiểu (đ)', type: 'number', render: (r) => money(Number(r.minOrder)) },
        { key: 'quantity', label: 'Tổng lượt dùng', type: 'number', help: '0 = không giới hạn', render: (r) => `${r.used}/${Number(r.quantity) || '∞'}` },
        { key: 'startsAt', label: 'Bắt đầu', type: 'datetime', hideInList: true },
        { key: 'endsAt', label: 'Kết thúc', type: 'datetime', render: (r) => (r.endsAt ? dateTime(String(r.endsAt)) : 'Không hạn') },
        { key: 'isPublic', label: 'Hiện công khai', type: 'checkbox' },
        { key: 'isActive', label: 'Đang chạy', type: 'checkbox' },
        { key: 'description', label: 'Điều kiện / mô tả', type: 'textarea' },
      ]}
    />
  );
}

// ================================================================ Yêu cầu của khách
interface Lead {
  id: number;
  type: string;
  productName?: string;
  name: string;
  phone: string;
  email?: string;
  date?: string;
  quantity: number;
  optionText?: string;
  note?: string;
  status: string;
  staffNote?: string;
  createdAt: string;
}
const LEAD_TYPE: Record<string, string> = { lead: 'Tư vấn', booking: 'Đặt lịch', contact: 'Liên hệ' };
const LEAD_STATUS: Record<string, string> = { new: 'Mới', contacted: 'Đã liên hệ', done: 'Hoàn tất', cancelled: 'Hủy' };

export function LeadsAdmin() {
  const [rows, setRows] = useState<Lead[]>([]);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const load = () => api.get<Lead[]>(`/api/admin/leads${qs({ status, type })}`).then(setRows).catch((e) => toast((e as Error).message, 'err'));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, type]);
  const save = async (l: Lead, patch: Partial<Lead>) => {
    try {
      await api.put(`/api/admin/leads/${l.id}`, { status: l.status, staffNote: l.staffNote, ...patch });
      toast('Đã lưu');
      load();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  return (
    <div>
      <div className="admin-head">
        <h2>Yêu cầu khách hàng ({rows.length})</h2>
        <div className="row-end">
          <select aria-label="Loại" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Mọi loại</option>
            {Object.entries(LEAD_TYPE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(LEAD_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="box">
        <table className="table">
          <thead>
            <tr>
              <th>Gửi lúc</th>
              <th>Loại</th>
              <th>Khách</th>
              <th>Nội dung</th>
              <th>Trạng thái</th>
              <th>Ghi chú xử lý</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="nowrap">{dateTime(l.createdAt)}</td>
                <td>{LEAD_TYPE[l.type]}</td>
                <td>
                  <b>{l.name}</b>
                  <br />
                  <a href={`tel:${l.phone}`}>{l.phone}</a>
                  {l.email && <div>{l.email}</div>}
                </td>
                <td>
                  {l.productName && <b>{l.productName}</b>}
                  {l.optionText && <div>{l.optionText}</div>}
                  {l.date && <div>Ngày: {new Date(l.date).toLocaleDateString('vi-VN')}{l.type === 'booking' && ` · ${l.quantity} khách`}</div>}
                  {l.note && <div className="muted">{l.note}</div>}
                </td>
                <td>
                  <select aria-label="Đổi trạng thái" value={l.status} onChange={(e) => save(l, { status: e.target.value })}>
                    {Object.entries(LEAD_STATUS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input aria-label="Ghi chú xử lý" defaultValue={l.staffNote ?? ''} onBlur={(e) => e.target.value !== (l.staffNote ?? '') && save(l, { staffNote: e.target.value })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <div className="muted">Chưa có yêu cầu nào.</div>}
      </div>
    </div>
  );
}
