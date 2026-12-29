import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api';
import { Breadcrumb, Modal, ProductImage } from '../components';
import { PanelZone } from '../panels';
import { useSetting } from '../site';
import { buildStore, cart, toast, useBuild, useCustomer, type BuildConfig } from '../store';
import type { BuildSlot, ProductCardData, ProductList } from '../types';
import { money } from '../utils';

const attrOf = (p: ProductCardData, name: string) => p.attributes.find((a) => a.name === name)?.value;
const matchNames = (s: BuildSlot) => (s.matchAttributes ?? '').split(',').map((x) => x.trim()).filter(Boolean);

/** Điều kiện tương thích cho một ô: lấy giá trị thông số từ linh kiện đã chọn ở các ô khác. */
function compatFilters(slot: BuildSlot, config: BuildConfig) {
  const out: string[] = [];
  for (const name of matchNames(slot)) {
    for (const [sid, pick] of Object.entries(config)) {
      if (Number(sid) === slot.id) continue;
      const v = attrOf(pick.product, name);
      if (v) {
        out.push(`${name}:${v}`);
        break;
      }
    }
  }
  return out;
}

/** Cảnh báo những cặp linh kiện đã chọn nhưng lệch thông số. */
function conflicts(slots: BuildSlot[], config: BuildConfig) {
  const msgs: string[] = [];
  for (const s of slots) {
    const pick = config[s.id];
    if (!pick) continue;
    for (const name of matchNames(s)) {
      const mine = attrOf(pick.product, name);
      if (!mine) continue;
      for (const other of slots) {
        if (other.id === s.id || other.sortOrder > s.sortOrder) continue;
        const op = config[other.id];
        const ov = op && attrOf(op.product, name);
        if (ov && ov !== mine) msgs.push(`${s.name} (${name} ${mine}) không khớp ${other.name} (${name} ${ov}).`);
      }
    }
  }
  return msgs;
}

function PickerModal({ slot, config, onPick, onClose }: { slot: BuildSlot; config: BuildConfig; onPick: (p: ProductCardData) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('');
  const [brand, setBrand] = useState('');
  const [onlyCompat, setOnlyCompat] = useState(true);
  const [data, setData] = useState<ProductList | null>(null);
  const compat = compatFilters(slot, config);
  useEffect(() => {
    api
      .get<ProductList>('/api/products' + qs({ categoryId: slot.categoryId, q, sort, brand, f: onlyCompat ? compat : [], pageSize: 100, facets: 1 }))
      .then(setData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot.categoryId, q, sort, brand, onlyCompat, compat.join('|')]);
  return (
    <Modal title={`Chọn ${slot.name}`} onClose={onClose} wide>
      <div className="picker-bar">
        <input placeholder="Tìm theo tên, mã…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <select value={brand} onChange={(e) => setBrand(e.target.value)}>
          <option value="">Tất cả hãng</option>
          {data?.facets?.brands.map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name} ({b.count})
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="">Nổi bật</option>
          <option value="price-asc">Giá tăng dần</option>
          <option value="price-desc">Giá giảm dần</option>
        </select>
        {compat.length > 0 && (
          <label className="check">
            <input type="checkbox" checked={onlyCompat} onChange={(e) => setOnlyCompat(e.target.checked)} /> Chỉ hiện tương thích ({compat.join(', ')})
          </label>
        )}
      </div>
      <div className="picker-list">
        {data?.items.length === 0 && <p className="muted center">Không có linh kiện phù hợp.</p>}
        {data?.items.map((p) => (
          <div key={p.id} className="picker-item">
            <ProductImage src={p.imageUrl} icon={p.categoryIcon} name={p.name} size="sm" />
            <div className="pi-info">
              <Link to={`/san-pham/${p.slug}`} target="_blank">
                {p.name}
              </Link>
              <small className="muted">
                Mã: {p.sku} · Bảo hành: {p.warranty} · {p.stock > 0 ? <span className="in-stock">Còn hàng</span> : <span className="out-stock">Liên hệ</span>}
              </small>
              <small>{p.attributes.map((a) => `${a.name}: ${a.value}`).join(' · ')}</small>
            </div>
            <div className="pi-price">
              {p.oldPrice && p.oldPrice > p.price && <s>{money(p.oldPrice)}</s>}
              <b>{money(p.price)}</b>
            </div>
            <button className="btn primary" onClick={() => onPick(p)}>
              Chọn
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function exportRows(slots: BuildSlot[], config: BuildConfig) {
  return slots.filter((s) => config[s.id]).map((s, i) => ({ stt: i + 1, slot: s.name, ...config[s.id] }));
}

export function BuildPcPage() {
  const build = useBuild();
  const customer = useCustomer();
  const siteName = useSetting('siteName');
  const hotline = useSetting('hotline');
  const [slots, setSlots] = useState<BuildSlot[]>([]);
  const [picking, setPicking] = useState<BuildSlot | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveName, setSaveName] = useState<string | null>(null);
  const [sp] = useSearchParams();
  const config = build.configs[build.active] ?? {};
  const total = useMemo(() => Object.values(config).reduce((s, p) => s + p.product.price * p.quantity, 0), [config]);
  const warn = conflicts(slots, config);
  const tabName = `Cấu hình ${build.active + 1}`;

  useEffect(() => {
    api.get<BuildSlot[]>('/api/buildpc/slots').then(setSlots);
  }, []);

  // Mở cấu hình đã lưu: /buildpc?saved=ID
  useEffect(() => {
    const id = sp.get('saved');
    if (!id || !customer) return;
    (async () => {
      const list = await api.get<{ id: number; name: string; itemsJson: string }[]>('/api/me/builds');
      const b = list.find((x) => String(x.id) === id);
      if (!b) return;
      const items = JSON.parse(b.itemsJson) as { slotId: number; productId: number; quantity: number }[];
      const prods = await api.get<ProductList>('/api/products' + qs({ ids: items.map((i) => i.productId).join(','), pageSize: 100 }));
      const cfg: BuildConfig = {};
      for (const it of items) {
        const p = prods.items.find((x) => x.id === it.productId);
        if (p) cfg[it.slotId] = { product: p, quantity: it.quantity };
      }
      setConfig(cfg);
      toast(`Đã mở cấu hình "${b.name}"`);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp, customer]);

  const setConfig = (cfg: BuildConfig) => buildStore.set((b) => ({ ...b, configs: b.configs.map((c, i) => (i === b.active ? cfg : c)) }));
  const pick = (slot: BuildSlot, p: ProductCardData) => {
    setConfig({ ...config, [slot.id]: { product: p, quantity: config[slot.id]?.quantity ?? 1 } });
    setPicking(null);
  };
  const setQty = (slot: BuildSlot, q: number) => setConfig({ ...config, [slot.id]: { ...config[slot.id], quantity: Math.max(1, q) } });
  const remove = (slot: BuildSlot) => {
    const c = { ...config };
    delete c[slot.id];
    setConfig(c);
  };
  const requireAny = () => {
    if (Object.keys(config).length === 0) {
      toast('Bạn chưa chọn sản phẩm nào', 'err');
      return false;
    }
    return true;
  };

  const addToCart = () => {
    if (!requireAny()) return;
    const missing = slots.filter((s) => s.required && !config[s.id]).map((s) => s.name);
    if (missing.length && !confirm(`Cấu hình còn thiếu: ${missing.join(', ')}. Vẫn thêm vào giỏ?`)) return;
    for (const s of slots) if (config[s.id]) cart.add(config[s.id].product, config[s.id].quantity, tabName);
  };

  const tableHtml = () => {
    const rows = exportRows(slots, config);
    return `<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial;font-size:13px">
<tr><th colspan="6" style="font-size:16px">${siteName} - ${tabName} - Hotline ${hotline}</th></tr>
<tr style="background:#eee"><th>STT</th><th>Linh kiện</th><th>Sản phẩm</th><th>Đơn giá</th><th>SL</th><th>Thành tiền</th></tr>
${rows.map((r) => `<tr><td>${r.stt}</td><td>${r.slot}</td><td>${r.product.name} (${r.product.sku})</td><td align="right">${money(r.product.price)}</td><td align="center">${r.quantity}</td><td align="right">${money(r.product.price * r.quantity)}</td></tr>`).join('')}
<tr><td colspan="5" align="right"><b>Tổng chi phí</b></td><td align="right"><b>${money(total)}</b></td></tr></table>`;
  };

  const download = (blob: Blob, name: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const exportExcel = () => {
    if (!requireAny()) return;
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>${tableHtml()}</body></html>`;
    download(new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel' }), `cau-hinh-${build.active + 1}.xls`);
  };

  const exportImage = () => {
    if (!requireAny()) return;
    const rows = exportRows(slots, config);
    const W = 1000, rowH = 34, H = 120 + rows.length * rowH + 60;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#e30019';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = primary;
    g.fillRect(0, 0, W, 60);
    g.fillStyle = '#fff';
    g.font = 'bold 22px Arial';
    g.fillText(`${siteName} - ${tabName}`, 20, 38);
    g.font = '14px Arial';
    g.fillText(`Hotline: ${hotline} · ${new Date().toLocaleDateString('vi-VN')}`, W - 300, 38);
    g.fillStyle = '#333';
    g.font = 'bold 14px Arial';
    const cols = [20, 70, 260, 720, 800, 860];
    ['#', 'Linh kiện', 'Sản phẩm', 'Đơn giá', 'SL', 'Thành tiền'].forEach((t, i) => g.fillText(t, cols[i], 95));
    g.font = '13px Arial';
    rows.forEach((r, i) => {
      const y = 95 + (i + 1) * rowH;
      g.strokeStyle = '#eee';
      g.beginPath();
      g.moveTo(20, y - 22);
      g.lineTo(W - 20, y - 22);
      g.stroke();
      const name = r.product.name.length > 60 ? r.product.name.slice(0, 58) + '…' : r.product.name;
      [String(r.stt), r.slot, name, money(r.product.price), String(r.quantity), money(r.product.price * r.quantity)].forEach((t, k) => g.fillText(t, cols[k], y));
    });
    g.fillStyle = primary;
    g.font = 'bold 18px Arial';
    g.fillText(`Tổng chi phí: ${money(total)}`, W - 330, H - 25);
    c.toBlob((b) => b && download(b, `cau-hinh-${build.active + 1}.png`));
  };

  const printView = () => {
    if (!requireAny()) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<html><head><meta charset="utf-8"><title>${tabName}</title></head><body>${tableHtml()}<script>setTimeout(()=>print(),300)</script></body></html>`);
    w.document.close();
  };

  const save = async () => {
    if (!saveName?.trim()) return;
    const items = Object.entries(config).map(([slotId, p]) => ({ slotId: Number(slotId), productId: p.product.id, quantity: p.quantity }));
    await api.post('/api/me/builds', { name: saveName, items });
    toast('Đã lưu cấu hình vào tài khoản');
    setSaveName(null);
  };

  return (
    <div>
      <Breadcrumb items={[{ label: 'Xây dựng cấu hình máy tính' }]} />
      <PanelZone page="buildpc" position="top" />
      <div className="box buildpc">
        <h1>Xây Dựng Cấu Hình Máy Tính</h1>
        <div className="tabs">
          {build.configs.map((c, i) => (
            <button key={i} className={i === build.active ? 'on' : ''} onClick={() => buildStore.set((b) => ({ ...b, active: i }))}>
              Cấu hình {i + 1} {Object.keys(c).length > 0 && <small>({Object.keys(c).length})</small>}
            </button>
          ))}
        </div>
        <div className="build-top">
          <button className="btn" onClick={() => setConfirmReset(true)}>
            ↺ Làm mới
          </button>
          <span className="build-total">
            Chi phí dự tính: <b>{money(total)}</b>
          </span>
        </div>
        {warn.length > 0 && (
          <div className="warn">
            {warn.map((w) => (
              <div key={w}>⚠️ {w}</div>
            ))}
          </div>
        )}
        <div className="slots">
          {slots.map((s, i) => {
            const p = config[s.id];
            return (
              <div key={s.id} className="slot">
                <div className="slot-name">
                  <span>{i + 1}. </span>
                  {s.icon} {s.name}
                  {s.required && <em>*</em>}
                </div>
                {p ? (
                  <div className="slot-pick">
                    <ProductImage src={p.product.imageUrl} icon={p.product.categoryIcon} name={p.product.name} size="sm" />
                    <div className="pi-info">
                      <Link to={`/san-pham/${p.product.slug}`}>{p.product.name}</Link>
                      <small className="muted">
                        Mã: {p.product.sku} · Bảo hành: {p.product.warranty}
                      </small>
                    </div>
                    <b className="price">{money(p.product.price)}</b>
                    {s.allowQuantity ? (
                      <div className="qty">
                        <button onClick={() => setQty(s, p.quantity - 1)}>−</button>
                        <input value={p.quantity} onChange={(e) => setQty(s, Number(e.target.value) || 1)} />
                        <button onClick={() => setQty(s, p.quantity + 1)}>+</button>
                      </div>
                    ) : (
                      <span className="qty-fixed">x1</span>
                    )}
                    <b className="price">{money(p.product.price * p.quantity)}</b>
                    <div className="slot-actions">
                      <button className="link" onClick={() => setPicking(s)}>
                        ✎ Đổi
                      </button>
                      <button className="link danger" onClick={() => remove(s)}>
                        🗑 Xóa
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="btn outline pick-btn" onClick={() => setPicking(s)}>
                    + Chọn {s.name}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="build-bottom">
          <span className="build-total">
            Chi phí dự tính: <b>{money(total)}</b>
          </span>
          <div className="build-actions">
            <button className="btn" onClick={exportImage}>
              🖼️ Tải ảnh cấu hình
            </button>
            <button className="btn" onClick={exportExcel}>
              📊 Tải file Excel
            </button>
            <button className="btn" onClick={printView}>
              🖨️ Xem & In
            </button>
            <button className="btn" onClick={() => (customer ? requireAny() && setSaveName(tabName) : toast('Vui lòng đăng nhập để lưu cấu hình', 'err'))}>
              💾 Lưu cấu hình
            </button>
            <button className="btn primary" onClick={addToCart}>
              🛒 Thêm vào giỏ hàng
            </button>
          </div>
        </div>
      </div>
      <PanelZone page="buildpc" position="bottom" />
      {picking && <PickerModal slot={picking} config={config} onPick={(p) => pick(picking, p)} onClose={() => setPicking(null)} />}
      {confirmReset && (
        <Modal title="Làm mới cấu hình" onClose={() => setConfirmReset(false)}>
          <p>Thao tác này sẽ xóa toàn bộ linh kiện của {tabName}. Bạn chắc chắn?</p>
          <div className="row-end">
            <button className="btn" onClick={() => setConfirmReset(false)}>
              Hủy
            </button>
            <button
              className="btn primary"
              onClick={() => {
                setConfig({});
                setConfirmReset(false);
              }}
            >
              Xác nhận
            </button>
          </div>
        </Modal>
      )}
      {saveName !== null && (
        <Modal title="Lưu cấu hình" onClose={() => setSaveName(null)}>
          <div className="form">
            <label>
              Tên cấu hình
              <input value={saveName} onChange={(e) => setSaveName(e.target.value)} autoFocus />
            </label>
            <button className="btn primary block" onClick={save}>
              Lưu
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
