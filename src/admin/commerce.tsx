import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api';
import { Modal } from '../components';
import { toast } from '../store';
import type { Category, OptionGroup } from '../types';
import { CDT_STATUS, dateTime, money, ORDER_STATUS, parseJson, SHIPMENT_STATUS } from '../utils';
import { RecordForm, type Field } from './crud';

type Row = Record<string, unknown> & { id: number };

// ================================================================ Sản phẩm
interface AttrRow {
  name: string;
  value: string;
  filterable: boolean;
}
/** Phân loại khách phải chọn khi mua: màu, dung lượng, size… kèm mức cộng giá. */
function OptionsEditor({ groups, onChange }: { groups: OptionGroup[]; onChange: (g: OptionGroup[]) => void }) {
  const setG = (i: number, patch: Partial<OptionGroup>) => onChange(groups.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setV = (i: number, k: number, patch: Partial<OptionGroup['values'][number]>) => setG(i, { values: groups[i].values.map((v, j) => (j === k ? { ...v, ...patch } : v)) });
  return (
    <div>
      <h4>Phân loại (màu, size, dung lượng…)</h4>
      {groups.map((x, i) => (
        <div key={i} className="box opt-group">
          <div className="opt-row">
            <input aria-label="Tên phân loại" placeholder="Tên phân loại, ví dụ Màu sắc" value={x.name} onChange={(e) => setG(i, { name: e.target.value })} />
            <button type="button" className="link danger" onClick={() => onChange(groups.filter((_, j) => j !== i))}>
              Xóa phân loại
            </button>
          </div>
          {x.values.map((v, k) => (
            <div key={k} className="opt-row">
              <input aria-label="Lựa chọn" placeholder="Lựa chọn, ví dụ Đen" value={v.label} onChange={(e) => setV(i, k, { label: e.target.value })} />
              <input aria-label="Mã màu" placeholder="Mã màu (#111, không bắt buộc)" value={v.color ?? ''} onChange={(e) => setV(i, k, { color: e.target.value || null })} />
              <input aria-label="Cộng thêm giá" type="number" min={0} title="Cộng thêm vào giá bán (đ)" value={v.add} onChange={(e) => setV(i, k, { add: Number(e.target.value) || 0 })} />
              <button type="button" className="link danger" onClick={() => setG(i, { values: x.values.filter((_, j) => j !== k) })}>
                Xóa
              </button>
            </div>
          ))}
          <button type="button" className="btn small" onClick={() => setG(i, { values: [...x.values, { label: '', add: 0 }] })}>
            + Thêm lựa chọn
          </button>
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => onChange([...groups, { name: '', values: [{ label: '', add: 0 }] }])}>
        + Thêm phân loại
      </button>
    </div>
  );
}

export function ProductsAdmin() {
  const [rows, setRows] = useState<Row[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([]);
  const [q, setQ] = useState('');
  const [catId, setCatId] = useState('');
  const [edit, setEdit] = useState<(Row & { attributes: AttrRow[] }) | null>(null);
  const [groups, setGroups] = useState<OptionGroup[]>([]);
  const load = () => api.get<Row[]>(`/api/admin/products${qs({ q, categoryId: catId })}`).then(setRows);
  useEffect(() => {
    api.get<Category[]>('/api/admin/categories').then(setCats);
    api.get<{ id: number; name: string }[]>('/api/admin/brands').then(setBrands);
  }, []);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, catId]);

  const fields: Field<Row>[] = [
    { key: 'name', label: 'Tên sản phẩm', required: true, wide: true },
    { key: 'sku', label: 'Mã (SKU)', required: true },
    { key: 'slug', label: 'Slug (bỏ trống tự sinh)' },
    { key: 'categoryId', label: 'Danh mục', type: 'select', options: cats.map((c) => ({ value: c.id, label: `${c.icon ?? ''} ${c.name}` })) },
    { key: 'brandId', label: 'Thương hiệu', type: 'select', options: [{ value: null, label: '—' }, ...brands.map((b) => ({ value: b.id, label: b.name }))] },
    { key: 'price', label: 'Giá bán (đã gồm VAT)', type: 'number' },
    { key: 'oldPrice', label: 'Giá gạch', type: 'number' },
    { key: 'stock', label: 'Tồn kho', type: 'number' },
    { key: 'warranty', label: 'Bảo hành' },
    { key: 'sortOrder', label: 'Thứ tự', type: 'number' },
    { key: 'saleMode', label: 'Cách bán', type: 'select', options: [{ value: 'cart', label: 'Giỏ hàng, giao tận nơi' }, { value: 'digital', label: 'Sản phẩm số / khóa học (không giao hàng)' }, { value: 'booking', label: 'Đặt lịch (tour, phòng)' }, { value: 'lead', label: 'Đăng ký tư vấn (xe, gói dịch vụ)' }] },
    { key: 'icon', label: 'Biểu tượng khi chưa có ảnh (emoji)' },
    { key: 'isActive', label: 'Đang bán', type: 'checkbox' },
    { key: 'isFeatured', label: 'Nổi bật', type: 'checkbox' },
    { key: 'imageUrl', label: 'Ảnh chính', type: 'image', wide: true },
    { key: 'images', label: 'Ảnh phụ (mỗi dòng một URL)', type: 'textarea' },
    { key: 'summary', label: 'Thông số tóm tắt (mỗi dòng một ý)', type: 'textarea' },
    { key: 'promotion', label: 'Khuyến mãi (mỗi dòng một ý)', type: 'textarea' },
    { key: 'description', label: 'Bài viết mô tả (HTML)', type: 'html' },
    { key: 'cdtProductCode', label: 'Mã vật tư CDT (DMVT)', help: 'Bỏ trống thì gửi SKU sang CDT' },
    { key: 'unitCode', label: 'Mã ĐVT CDT' },
    { key: 'taxCode', label: 'Mã thuế CDT' },
    { key: 'taxRate', label: 'Thuế suất %', type: 'number' },
  ];

  const open = async (id?: number) => {
    setGroups([]);
    if (!id) {
      setEdit({ id: 0, name: '', sku: '', categoryId: cats[0]?.id ?? 0, brandId: null, price: 0, stock: 0, isActive: true, isFeatured: false, sortOrder: 0, attributes: [], taxRate: 8, unitCode: 'CAI', saleMode: 'cart' });
      return;
    }
    const p = await api.get<Row & { attributes: AttrRow[]; optionsJson?: string }>(`/api/admin/products/${id}`);
    setGroups(parseJson<OptionGroup[]>(p.optionsJson, []));
    setEdit(p);
  };
  const save = async () => {
    if (!edit) return;
    const kept = groups.map((x) => ({ name: x.name.trim(), values: x.values.filter((v) => v.label.trim()) })).filter((x) => x.name && x.values.length);
    const body = { ...edit, optionsJson: kept.length ? JSON.stringify(kept) : null };
    try {
      if (edit.id) await api.put(`/api/admin/products/${edit.id}`, body);
      else await api.post('/api/admin/products', body);
      toast('Đã lưu sản phẩm');
      setEdit(null);
      load();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  const setAttr = (i: number, patch: Partial<AttrRow>) => edit && setEdit({ ...edit, attributes: edit.attributes.map((a, j) => (j === i ? { ...a, ...patch } : a)) });

  return (
    <div>
      <div className="admin-head">
        <h2>Sản phẩm ({rows.length})</h2>
        <div className="row-end">
          <input placeholder="Tìm tên, mã…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={catId} onChange={(e) => setCatId(e.target.value)}>
            <option value="">Mọi danh mục</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="btn primary" onClick={() => open()}>
            + Thêm sản phẩm
          </button>
        </div>
      </div>
      <div className="box">
        <table className="table">
          <thead>
            <tr>
              <th />
              <th>Mã</th>
              <th>Tên</th>
              <th>Danh mục</th>
              <th>Hãng</th>
              <th>Giá</th>
              <th>Tồn</th>
              <th>Bán</th>
              <th>Nổi bật</th>
              <th>Mã CDT</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.imageUrl ? <img className="thumb" src={String(r.imageUrl)} alt="" /> : String(r.icon ?? '🖼️')}</td>
                <td>{String(r.sku)}</td>
                <td>
                  {String(r.name)} {r.demo ? <small className="muted">(mẫu)</small> : null}
                </td>
                <td>{String(r.category ?? '')}</td>
                <td>{String(r.brand ?? '')}</td>
                <td className="nowrap">{money(Number(r.price))}</td>
                <td className={Number(r.stock) <= 5 ? 'danger' : ''}>{String(r.stock)}</td>
                <td>{r.isActive ? '✔' : ''}</td>
                <td>{r.isFeatured ? '⭐' : ''}</td>
                <td>{String(r.cdtProductCode ?? '')}</td>
                <td className="nowrap">
                  <button className="link" onClick={() => open(r.id)}>
                    Sửa
                  </button>{' '}
                  <button
                    className="link danger"
                    onClick={async () => {
                      if (!confirm('Xóa sản phẩm?')) return;
                      try {
                        await api.del(`/api/admin/products/${r.id}`);
                        load();
                      } catch (e) {
                        toast((e as Error).message, 'err');
                      }
                    }}
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={edit.id ? `Sửa sản phẩm #${edit.id}` : 'Thêm sản phẩm'} onClose={() => setEdit(null)} wide>
          {typeof edit.cdtActive === 'boolean' && (
            <p className="muted small">
              🔗 Mã này nối với CDT. Khi đang bật lấy danh mục từ CDT thì tên, giá, tồn, danh mục, ĐVT, thuế và thông số theo CDT, sửa ở đây sẽ không giữ lại. Ảnh, mô tả, giá gạch, thứ tự, ẩn/hiện vẫn sửa được.
            </p>
          )}
          <RecordForm fields={fields} row={edit} onChange={(r) => setEdit(r as typeof edit)} />
          <OptionsEditor groups={groups} onChange={setGroups} />
          <h4>Thông số kỹ thuật (dùng cho bảng thông số, bộ lọc và luật tương thích Build PC)</h4>
          <table className="table attr-table">
            <thead>
              <tr>
                <th>Tên thông số</th>
                <th>Giá trị</th>
                <th>Dùng lọc</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {edit.attributes.map((a, i) => (
                <tr key={i}>
                  <td>
                    <input value={a.name} onChange={(e) => setAttr(i, { name: e.target.value })} placeholder="Socket" />
                  </td>
                  <td>
                    <input value={a.value} onChange={(e) => setAttr(i, { value: e.target.value })} placeholder="LGA1700" />
                  </td>
                  <td>
                    <input type="checkbox" checked={a.filterable} onChange={(e) => setAttr(i, { filterable: e.target.checked })} />
                  </td>
                  <td>
                    <button className="link danger" onClick={() => setEdit({ ...edit, attributes: edit.attributes.filter((_, j) => j !== i) })}>
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn small" onClick={() => setEdit({ ...edit, attributes: [...edit.attributes, { name: '', value: '', filterable: true }] })}>
            + Thêm thông số
          </button>
          <div className="row-end">
            <button className="btn" onClick={() => setEdit(null)}>
              Hủy
            </button>
            <button className="btn primary" onClick={save}>
              Lưu
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ================================================================ Đơn hàng
interface OrderRow {
  id: number;
  code: string;
  customerName: string;
  phone: string;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  cdtSyncStatus: string;
  cdtOrderNumber?: string;
  cdtStatusName?: string;
  createdAt: string;
  items: number;
  shipment?: string;
}
export function OrdersAdmin() {
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState<{ total: number; counts: Record<string, number>; items: OrderRow[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const status = sp.get('status') ?? '';
  const load = () => api.get<typeof data>(`/api/admin/orders${qs({ status, cdt: sp.get('cdt'), q: sp.get('q'), from: sp.get('from'), to: sp.get('to'), page: sp.get('page') })}`).then(setData);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp.toString()]);
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp);
    if (v) p.set(k, v);
    else p.delete(k);
    p.delete('page');
    setSp(p);
  };
  const all = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);
  return (
    <div>
      <div className="admin-head">
        <h2>Đơn hàng</h2>
        <div className="row-end">
          <input placeholder="Mã đơn, SĐT, tên, số MT35…" defaultValue={sp.get('q') ?? ''} onKeyDown={(e) => e.key === 'Enter' && set('q', (e.target as HTMLInputElement).value)} />
          <input type="date" value={sp.get('from') ?? ''} onChange={(e) => set('from', e.target.value)} />
          <input type="date" value={sp.get('to') ?? ''} onChange={(e) => set('to', e.target.value)} />
          <select value={sp.get('cdt') ?? ''} onChange={(e) => set('cdt', e.target.value)}>
            <option value="">CDT: tất cả</option>
            {Object.entries(CDT_STATUS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <button
            className="btn"
            disabled={busy}
            title="Gửi các đơn chưa gửi / gửi lỗi sang CDTEngine (tối đa 50 đơn)"
            onClick={async () => {
              setBusy(true);
              try {
                const r = await api.post<{ total: number; ok: number; fail: number }>('/api/admin/cdt/push-pending');
                toast(`Đã gửi ${r.total} đơn: ${r.ok} thành công, ${r.fail} lỗi`, r.fail ? 'err' : 'ok');
                load();
              } catch (e) {
                toast((e as Error).message, 'err');
              } finally {
                setBusy(false);
              }
            }}
          >
            🔗 Gửi đơn tồn sang CDT
          </button>
        </div>
      </div>
      <div className="tabs">
        <button className={!status ? 'on' : ''} onClick={() => set('status', '')}>
          Tất cả ({all})
        </button>
        {Object.entries(ORDER_STATUS).map(([k, l]) => (
          <button key={k} className={status === k ? 'on' : ''} onClick={() => set('status', k)}>
            {l} ({data?.counts[k] ?? 0})
          </button>
        ))}
      </div>
      <div className="box">
        <table className="table">
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Ngày</th>
              <th>Khách hàng</th>
              <th>SL</th>
              <th>Tổng tiền</th>
              <th>Thanh toán</th>
              <th>Trạng thái</th>
              <th>Giao hàng</th>
              <th>CDT (MT35)</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link to={`/admin/don-hang/${o.id}`}>{o.code}</Link>
                </td>
                <td className="nowrap">{dateTime(o.createdAt)}</td>
                <td>
                  {o.customerName}
                  <br />
                  <small>{o.phone}</small>
                </td>
                <td>{o.items}</td>
                <td className="nowrap">{money(o.total)}</td>
                <td>
                  {o.paymentMethod} · {o.paymentStatus === 'paid' ? '✅' : 'chưa'}
                </td>
                <td>
                  <span className={`status st-${o.status}`}>{ORDER_STATUS[o.status]}</span>
                </td>
                <td>{o.shipment ? SHIPMENT_STATUS[o.shipment] : ''}</td>
                <td>
                  <span className={`cdt cdt-${o.cdtSyncStatus}`}>{CDT_STATUS[o.cdtSyncStatus]}</span>
                  {o.cdtOrderNumber && <div><small>{o.cdtOrderNumber} · {o.cdtStatusName}</small></div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.total > 50 && (
          <div className="pager">
            {Array.from({ length: Math.ceil(data.total / 50) }, (_, i) => (
              <button key={i} className={String(i + 1) === (sp.get('page') ?? '1') ? 'on' : ''} onClick={() => setSp((p) => (p.set('page', String(i + 1)), p))}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface OrderDetailData {
  order: Row & {
    code: string;
    status: string;
    total: number;
    subtotal: number;
    shippingFee: number;
    discount: number;
    voucherCode?: string;
    paymentMethod: string;
    paymentStatus: string;
    cdtSyncStatus: string;
    cdtOrderNumber?: string;
    cdtOrderId?: string;
    cdtStatusName?: string;
    cdtLastError?: string;
    cdtSyncedAt?: string;
    cdtResponseJson?: string;
    createdAt: string;
    items: { id: number; sku: string; name: string; price: number; quantity: number; lineTotal: number; optionText?: string; buildName?: string }[];
    histories: { id: number; fromStatus?: string; toStatus: string; note?: string; by: string; at: string }[];
    shipments: (Row & { carrier: string; trackingCode?: string; status: string; fee: number; codAmount: number; shippedAt?: string; deliveredAt?: string })[];
  };
  next: string[];
  needReason: string[];
  cdtLogs: { id: number; action: string; ok: boolean; httpStatus?: number; message?: string; by: string; at: string }[];
}

const SHIP_FIELDS: Field<Row>[] = [
  { key: 'carrier', label: 'Đơn vị vận chuyển', type: 'select', options: ['Tự giao', 'GHN', 'GHTK', 'Viettel Post', 'J&T Express', 'Ninja Van', 'Ahamove', 'Grab Express'].map((v) => ({ value: v, label: v })) },
  { key: 'trackingCode', label: 'Mã vận đơn' },
  { key: 'status', label: 'Trạng thái', type: 'select', options: Object.entries(SHIPMENT_STATUS).map(([value, label]) => ({ value, label })) },
  { key: 'fee', label: 'Phí ship thực tế', type: 'number' },
  { key: 'codAmount', label: 'Tiền thu hộ (COD)', type: 'number' },
  { key: 'shipperName', label: 'Người giao' },
  { key: 'shipperPhone', label: 'SĐT người giao' },
  { key: 'note', label: 'Ghi chú', type: 'textarea' },
];

export function OrderDetailAdmin() {
  const { id } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState<OrderDetailData | null>(null);
  const [change, setChange] = useState<{ to: string; note: string } | null>(null);
  const [ship, setShip] = useState<Row | null>(null);
  const [edit, setEdit] = useState<Row | null>(null);
  const [payload, setPayload] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => api.get<OrderDetailData>(`/api/admin/orders/${id}`).then(setD);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!d) return null;
  const o = d.order;
  const run = async (fn: () => Promise<unknown>, okMsg?: string) => {
    setBusy(true);
    try {
      const r = (await fn()) as { message?: string; cdtMessage?: string } | undefined;
      toast(r?.message ?? r?.cdtMessage ?? okMsg ?? 'Đã cập nhật');
      await load();
    } catch (e) {
      toast((e as Error).message, 'err');
      await load();
    } finally {
      setBusy(false);
    }
  };
  let cdtData: Record<string, unknown> | null = null;
  try {
    cdtData = o.cdtResponseJson ? JSON.parse(o.cdtResponseJson) : null;
  } catch {
    /* bỏ qua */
  }
  const chain = (cdtData?.documentChain as { type: string; number: string; status?: string }[]) ?? [];
  const paySum = cdtData?.paymentSummary as { orderTotal?: string; paid?: string; remaining?: string; status?: string } | undefined;
  const qrImg = (cdtData?.paymentQr as { imagePng?: string } | undefined)?.imagePng;

  return (
    <div>
      <div className="admin-head">
        <h2>
          Đơn {o.code} <span className={`status st-${o.status}`}>{ORDER_STATUS[o.status]}</span>
        </h2>
        <div className="row-end">
          <button className="btn" onClick={() => setEdit({ ...o })}>
            ✎ Sửa thông tin
          </button>
          <button className="btn" onClick={() => window.print()}>
            🖨️ In
          </button>
          <button className="btn" onClick={() => nav('/admin/don-hang')}>
            ← Danh sách
          </button>
        </div>
      </div>
      <div className="grid-2 order-admin">
        <div>
          <div className="box">
            <h3>Chuyển trạng thái</h3>
            <div className="row">
              {d.next.length === 0 && <span className="muted">Đơn đã ở trạng thái cuối.</span>}
              {d.next.map((s) => (
                <button key={s} className={`btn ${['cancelled', 'returned'].includes(s) ? 'danger' : 'primary'}`} disabled={busy} onClick={() => setChange({ to: s, note: '' })}>
                  → {ORDER_STATUS[s]}
                </button>
              ))}
            </div>
          </div>
          <div className="box">
            <h3>Sản phẩm</h3>
            <table className="table">
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.sku}
                      {i.optionText && <div className="muted">{i.optionText}</div>}
                      {i.buildName && <div className="tag">🛠️ {i.buildName}</div>}
                    </td>
                    <td>{i.name}</td>
                    <td>{money(i.price)}</td>
                    <td>x{i.quantity}</td>
                    <td className="nowrap">{money(i.lineTotal)}</td>
                  </tr>
                ))}
                <tr><td colSpan={4}>Tạm tính</td><td>{money(o.subtotal)}</td></tr>
                <tr><td colSpan={4}>Phí vận chuyển</td><td>{money(o.shippingFee)}</td></tr>
                <tr><td colSpan={4}>Giảm giá {o.voucherCode && `(${o.voucherCode})`}</td><td>-{money(o.discount)}</td></tr>
                <tr><td colSpan={4}><b>Tổng cộng</b></td><td><b>{money(o.total)}</b></td></tr>
              </tbody>
            </table>
          </div>
          <div className="box">
            <h3>Khách hàng</h3>
            <p>
              <b>{String(o.customerName)}</b> · {String(o.phone)} · {String(o.email ?? '')}
            </p>
            <p>
              📍 {String(o.address)}
              {o.province ? `, ${String(o.province)}` : ''}
            </p>
            {o.note ? <p>📝 {String(o.note)}</p> : null}
            <p>
              💳 {o.paymentMethod === 'BANK' ? 'Chuyển khoản' : 'COD'} · {o.paymentStatus === 'paid' ? '✅ Đã thanh toán' : 'Chưa thanh toán'}
            </p>
            {o.invoiceRequested ? (
              <p>
                🧾 Xuất hóa đơn: {String(o.invoiceCompany)} · MST {String(o.invoiceTaxCode)} · {String(o.invoiceAddress ?? '')} · {String(o.invoiceEmail ?? '')}
              </p>
            ) : null}
          </div>
          <div className="box">
            <div className="row-between">
              <h3>Giao hàng</h3>
              <button className="btn small primary" onClick={() => setShip({ id: 0, carrier: 'Tự giao', status: 'preparing', fee: 0, codAmount: 0 })}>
                + Tạo vận đơn
              </button>
            </div>
            {o.shipments.length === 0 && <p className="muted">Chưa có vận đơn.</p>}
            {o.shipments.map((s) => (
              <div key={s.id} className="row-between shipment-row">
                <span>
                  🚚 <b>{s.carrier}</b> {s.trackingCode} · {SHIPMENT_STATUS[s.status]} · Thu hộ {money(s.codAmount)}
                  <br />
                  <small className="muted">
                    Gửi: {dateTime(s.shippedAt)} · Giao: {dateTime(s.deliveredAt)}
                  </small>
                </span>
                <span>
                  <button className="link" onClick={() => setShip({ ...s })}>
                    Sửa
                  </button>{' '}
                  <button className="link danger" onClick={() => confirm('Xóa vận đơn?') && run(() => api.del(`/api/admin/shipments/${s.id}`))}>
                    Xóa
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="box cdt-box">
            <h3>🔗 CDTEngine - Đơn hàng MT35</h3>
            <p>
              Trạng thái gửi: <span className={`cdt cdt-${o.cdtSyncStatus}`}>{CDT_STATUS[o.cdtSyncStatus]}</span>
              {o.cdtSyncedAt && <small> lúc {dateTime(o.cdtSyncedAt)}</small>}
            </p>
            {o.cdtOrderNumber && (
              <p>
                Số MT35: <b>{o.cdtOrderNumber}</b> · Trạng thái workflow: <b>{o.cdtStatusName}</b>
              </p>
            )}
            {o.cdtLastError && <div className="err">{o.cdtLastError}</div>}
            {chain.length > 0 && (
              <>
                <b>Chuỗi chứng từ</b>
                <ul>
                  {chain.map((c, i) => (
                    <li key={i}>
                      {c.type}: {c.number} {c.status && `(${c.status})`}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {paySum && (
              <p>
                Thanh toán CDT: đã thu {money(Number(paySum.paid))} / {money(Number(paySum.orderTotal))} · còn {money(Number(paySum.remaining))}
              </p>
            )}
            {qrImg && <img className="qr-small" src={`data:image/png;base64,${qrImg}`} alt="QR" />}
            <div className="row">
              {o.cdtSyncStatus !== 'synced' && (
                <button className="btn primary" disabled={busy} onClick={() => run(() => api.post(`/api/admin/orders/${o.id}/cdt/push`))}>
                  {o.cdtSyncStatus === 'failed' ? 'Gửi lại' : 'Gửi sang CDT (tạo MT35)'}
                </button>
              )}
              {o.cdtSyncStatus === 'synced' && (
                <button className="btn" disabled={busy} onClick={() => run(() => api.post(`/api/admin/orders/${o.id}/cdt/refresh`))}>
                  ⟳ Cập nhật trạng thái từ CDT
                </button>
              )}
              <button className="btn" onClick={async () => setPayload(JSON.stringify(await api.get(`/api/admin/orders/${o.id}/cdt/payload`), null, 2))}>
                Xem payload
              </button>
              {o.cdtSyncStatus === 'failed' && (
                <button
                  className="btn"
                  onClick={() => {
                    const reason = prompt('Lý do đặt lại (payload và Idempotency-Key sẽ được tạo mới ở lần gửi tới):');
                    if (reason) run(() => api.post(`/api/admin/orders/${o.id}/cdt/reset`, { reason }));
                  }}
                >
                  Đặt lại đồng bộ
                </button>
              )}
            </div>
            {d.cdtLogs.length > 0 && (
              <details>
                <summary>Nhật ký gọi CDT ({d.cdtLogs.length})</summary>
                <table className="table small">
                  <tbody>
                    {d.cdtLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="nowrap">{dateTime(l.at)}</td>
                        <td>{l.action}</td>
                        <td>{l.ok ? '✅' : '❌'} {l.httpStatus}</td>
                        <td>{l.message}</td>
                        <td>{l.by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </div>
          <div className="box">
            <h3>Lịch sử xử lý</h3>
            <ul className="timeline">
              {[...o.histories].reverse().map((h) => (
                <li key={h.id}>
                  <small>{dateTime(h.at)}</small> · <b>{h.by}</b>: {h.fromStatus && h.fromStatus !== h.toStatus ? `${ORDER_STATUS[h.fromStatus]} → ` : ''}
                  <b>{ORDER_STATUS[h.toStatus]}</b> {h.note && `- ${h.note}`}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {change && (
        <Modal title={`Chuyển sang "${ORDER_STATUS[change.to]}"`} onClose={() => setChange(null)}>
          <div className="form">
            <label>
              Ghi chú {d.needReason.includes(change.to) && '(bắt buộc nhập lý do)'}
              <textarea rows={3} value={change.note} onChange={(e) => setChange({ ...change, note: e.target.value })} />
            </label>
            <button
              className="btn primary block"
              onClick={() => {
                const c = change;
                setChange(null);
                run(() => api.post(`/api/admin/orders/${o.id}/status`, c));
              }}
            >
              Xác nhận
            </button>
          </div>
        </Modal>
      )}
      {ship && (
        <Modal title={ship.id ? 'Sửa vận đơn' : 'Tạo vận đơn'} onClose={() => setShip(null)} wide>
          <RecordForm fields={SHIP_FIELDS} row={ship} onChange={setShip} />
          <p className="muted small">Vận đơn chuyển "Đã lấy hàng/Đang vận chuyển" sẽ đưa đơn sang "Đang giao"; "Đã giao" sẽ đưa đơn sang "Đã giao".</p>
          <button
            className="btn primary"
            onClick={() => {
              const s = ship;
              setShip(null);
              run(() => (s.id ? api.put(`/api/admin/shipments/${s.id}`, s) : api.post(`/api/admin/orders/${o.id}/shipments`, s)));
            }}
          >
            Lưu vận đơn
          </button>
        </Modal>
      )}
      {edit && (
        <Modal title="Sửa thông tin đơn" onClose={() => setEdit(null)} wide>
          <RecordForm
            row={edit}
            onChange={setEdit}
            fields={[
              { key: 'customerName', label: 'Họ tên' },
              { key: 'phone', label: 'SĐT' },
              { key: 'email', label: 'Email' },
              { key: 'province', label: 'Tỉnh/TP' },
              { key: 'address', label: 'Địa chỉ', wide: true },
              { key: 'note', label: 'Ghi chú', type: 'textarea' },
              { key: 'paymentStatus', label: 'Thanh toán', type: 'select', options: [{ value: 'unpaid', label: 'Chưa thanh toán' }, { value: 'paid', label: 'Đã thanh toán' }] },
              { key: 'shippingFee', label: 'Phí vận chuyển', type: 'number' },
              { key: 'discount', label: 'Giảm giá', type: 'number' },
            ]}
          />
          {o.cdtSyncStatus === 'synced' && <p className="warn">Đơn đã vào CDT: sửa ở đây không cập nhật MT35, hãy sửa song song bên CDT.</p>}
          <button
            className="btn primary"
            onClick={() => {
              const e = edit;
              setEdit(null);
              run(() => api.put(`/api/admin/orders/${o.id}`, e));
            }}
          >
            Lưu
          </button>
        </Modal>
      )}
      {payload && (
        <Modal title="Payload §7.1 POST /api/web/v1/orders" onClose={() => setPayload(null)} wide>
          <pre className="mono pre">{payload}</pre>
        </Modal>
      )}
    </div>
  );
}

// ================================================================ Danh sách giao hàng
export function ShipmentsAdmin() {
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<(Row & { orderId: number; code: string; customerName: string; phone: string; address: string; carrier: string; trackingCode?: string; status: string; codAmount: number; fee: number; createdAt: string; shippedAt?: string; deliveredAt?: string })[]>([]);
  const load = () => api.get<typeof rows>(`/api/admin/shipments${qs({ status })}`).then(setRows);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  const setSt = async (r: (typeof rows)[number], s: string) => {
    try {
      await api.put(`/api/admin/shipments/${r.id}`, { ...r, status: s });
      load();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  const codTotal = rows.filter((r) => r.status === 'delivered').reduce((s, r) => s + r.codAmount, 0);
  return (
    <div>
      <div className="admin-head">
        <h2>Giao hàng</h2>
        <span className="muted">Tiền thu hộ đã giao (trong danh sách): <b>{money(codTotal)}</b></span>
      </div>
      <div className="tabs">
        <button className={!status ? 'on' : ''} onClick={() => setStatus('')}>
          Tất cả
        </button>
        {Object.entries(SHIPMENT_STATUS).map(([k, l]) => (
          <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="box">
        <table className="table">
          <thead>
            <tr>
              <th>Đơn</th>
              <th>Người nhận</th>
              <th>Địa chỉ</th>
              <th>ĐVVC</th>
              <th>Mã vận đơn</th>
              <th>COD</th>
              <th>Phí</th>
              <th>Trạng thái</th>
              <th>Ngày tạo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link to={`/admin/don-hang/${r.orderId}`}>{r.code}</Link>
                </td>
                <td>
                  {r.customerName}
                  <br />
                  <small>{r.phone}</small>
                </td>
                <td>{r.address}</td>
                <td>{r.carrier}</td>
                <td>{r.trackingCode}</td>
                <td>{money(r.codAmount)}</td>
                <td>{money(r.fee)}</td>
                <td>
                  <select value={r.status} onChange={(e) => setSt(r, e.target.value)}>
                    {Object.entries(SHIPMENT_STATUS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="nowrap">{dateTime(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ================================================================ CDTEngine
interface CdtCfg {
  enabled: boolean;
  baseUrl: string;
  siteCode: string;
  clientId: string;
  hasSecret: boolean;
  autoPush: string;
  defaultUnitCode?: string;
  defaultWarehouseCode?: string;
  defaultTaxCode?: string;
  defaultTaxRate: number;
  shippingProductCode?: string;
  timeoutSeconds: number;
  lastTestAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
  syncCatalog: boolean;
  syncSeconds: number;
  lastSyncAt?: string;
  lastSyncOk?: boolean;
  lastSyncMessage?: string;
}
export function CdtEngineAdmin() {
  const [c, setC] = useState<(Row & CdtCfg & { clientSecret: string; clearSecret: boolean }) | null>(null);
  const [test, setTest] = useState<{ ok: boolean; steps: { step: string; ok: boolean; message: string }[] } | null>(null);
  const [logs, setLogs] = useState<{ id: number; orderId?: number; action: string; ok: boolean; httpStatus?: number; message?: string; by: string; at: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const cfg = await api.get<CdtCfg>('/api/admin/cdt/config');
    setC({ id: 1, ...cfg, clientSecret: '', clearSecret: false });
    setLogs(await api.get('/api/admin/cdt/logs'));
  };
  useEffect(() => {
    load();
  }, []);
  if (!c) return null;
  const fields: Field<Row>[] = [
    { key: 'enabled', label: 'Bật tích hợp CDTEngine', type: 'checkbox', wide: true },
    { key: 'baseUrl', label: 'Base URL CDTEngine', help: 'Ví dụ https://cdtengine.congty.vn (không gồm /api/web/v1)', wide: true },
    { key: 'siteCode', label: 'Site code (X-Site-Code)', help: 'Ví dụ CBASGD133' },
    { key: 'clientId', label: 'Client ID', help: 'Ví dụ website-cbasgd133' },
    { key: 'clientSecret', label: c.hasSecret ? 'Client secret (đã lưu - nhập để thay)' : 'Client secret', help: 'Lưu mã hóa trên máy chủ, không bao giờ hiển thị lại.' },
    { key: 'clearSecret', label: 'Xóa secret đã lưu', type: 'checkbox' },
    {
      key: 'autoPush',
      label: 'Tự động tạo MT35',
      type: 'select',
      options: [
        { value: 'off', label: 'Tắt - admin bấm gửi từng đơn' },
        { value: 'onCreate', label: 'Ngay khi khách đặt hàng' },
        { value: 'onConfirm', label: 'Khi admin xác nhận đơn' },
      ],
    },
    { key: 'syncCatalog', label: 'Lấy danh mục, giá, còn/hết hàng từ CDT', type: 'checkbox', wide: true, help: 'CDT làm chủ tên, giá, thuế, nhóm và thuộc tính. Ảnh, mô tả, thứ tự vẫn sửa trên website.' },
    { key: 'syncSeconds', label: 'Nhịp lấy danh mục (giây)', type: 'number', help: 'Từ 30 giây. Giá luôn được hỏi lại CDT lúc khách đặt hàng.' },
    { key: 'timeoutSeconds', label: 'Timeout (giây)', type: 'number' },
    { key: 'defaultUnitCode', label: 'Mã ĐVT mặc định' },
    { key: 'defaultWarehouseCode', label: 'Mã kho mặc định' },
    { key: 'defaultTaxCode', label: 'Mã thuế mặc định' },
    { key: 'defaultTaxRate', label: 'Thuế suất mặc định %', type: 'number' },
    { key: 'shippingProductCode', label: 'Mã hàng "Phí vận chuyển" trong DMVT', help: 'Bỏ trống: phí ship chỉ ghi vào ghi chú MT35, không thành dòng DT35.' },
  ];
  const save = async () => {
    setBusy(true);
    try {
      await api.put('/api/admin/cdt/config', c);
      toast('Đã lưu cấu hình CDTEngine');
      await load();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <h2>🔗 Tích hợp CDTEngine - Đơn hàng MT35</h2>
      <div className="grid-2">
        <div className="box">
          <RecordForm fields={fields} row={c} onChange={(r) => setC(r as typeof c)} />
          <div className="row">
            <button className="btn primary" disabled={busy} onClick={save}>
              Lưu cấu hình
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setTest(await api.post('/api/admin/cdt/test'));
                  await load();
                } catch (e) {
                  toast((e as Error).message, 'err');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Kiểm tra kết nối
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  toast((await api.post<{ message: string }>('/api/admin/cdt/sync-catalog')).message);
                } catch (e) {
                  toast((e as Error).message, 'err');
                } finally {
                  await load();
                  setBusy(false);
                }
              }}
            >
              Lấy danh mục ngay
            </button>
          </div>
          <p className="muted small">"Kiểm tra kết nối" dùng cấu hình đã lưu: hãy Lưu trước khi kiểm tra.</p>
          {c.lastSyncAt && (
            <p>
              Lấy danh mục gần nhất: {dateTime(c.lastSyncAt)} · {c.lastSyncOk ? '✅' : '❌'} {c.lastSyncMessage}
            </p>
          )}
          {c.lastTestAt && (
            <p>
              Lần kiểm tra gần nhất: {dateTime(c.lastTestAt)} · {c.lastTestOk ? '✅' : '❌'} {c.lastTestMessage}
            </p>
          )}
          {test && (
            <ul className="test-steps">
              {test.steps.map((s) => (
                <li key={s.step} className={s.ok ? 'ok' : 'fail'}>
                  {s.ok ? '✅' : '❌'} <b>{s.step}</b>: {s.message}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="box">
          <h3>Luồng tích hợp</h3>
          <ol className="small">
            <li>
              Website xin token: <code>POST /api/web/v1/auth/token</code> với siteCode, clientId, clientSecret (§4.1).
            </li>
            <li>
              Đơn website gửi sang <code>POST /api/web/v1/orders</code> kèm <code>Idempotency-Key</code>; CDTEngine tạo <b>MT35/DT35</b> và khởi tạo sysWF (§7.1).
            </li>
            <li>Giá gửi là giá đã gồm VAT; mã hàng lấy theo "Mã vật tư CDT" của sản phẩm, trống thì dùng SKU.</li>
            <li>Gửi lại dùng đúng payload và khóa đã lưu nên không sinh MT35 thứ hai.</li>
            <li>
              Trạng thái workflow, chuỗi MT38/MT3A/MT32 và thanh toán đọc lại bằng <code>GET /api/web/v1/orders/{'{mã đơn}'}</code> (§7.2).
            </li>
          </ol>
        </div>
      </div>
      <h3>Nhật ký gọi CDTEngine</h3>
      <div className="box">
        <table className="table small">
          <thead>
            <tr>
              <th>Thời gian</th>
              <th>Đơn</th>
              <th>Thao tác</th>
              <th>Kết quả</th>
              <th>Thông báo</th>
              <th>Người chạy</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="nowrap">{dateTime(l.at)}</td>
                <td>{l.orderId && <Link to={`/admin/don-hang/${l.orderId}`}>#{l.orderId}</Link>}</td>
                <td>{l.action}</td>
                <td>
                  {l.ok ? '✅' : '❌'} {l.httpStatus}
                </td>
                <td>{l.message}</td>
                <td>{l.by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
