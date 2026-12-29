import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Loading } from '../components';
import { isDesignMessage, panelsFor } from '../design';
import { PANEL_TYPES } from '../panels';
import { useSite } from '../site';
import { toast } from '../store';
import type { Article, Panel, Theme, ThemeOptions } from '../types';
import { parseJson } from '../utils';
import { BlockForm, FOOTER_ONLY, LinkSuggestions, newPanel } from './blocks';
import { RecordForm } from './crud';
import { DEVICE_WIDTHS, themeGroups } from './platform';

type Row = Record<string, unknown>;
interface State {
  theme: Theme;
  panels: Panel[];
}

/** Trang nào có những vùng nào (khớp các PanelZone trong pages/). Mọi trang đều có thêm chân trang. */
const PAGES: { key: string; label: string; path: string; zones: [string, string][] }[] = [
  { key: 'home', label: 'Trang chủ', path: '/', zones: [['top', 'Đầu trang'], ['main', 'Nội dung chính'], ['bottom', 'Cuối trang']] },
  { key: 'category', label: 'Danh mục / tìm kiếm', path: '/tim-kiem', zones: [['top', 'Trên danh sách'], ['sidebar', 'Cột lọc'], ['bottom', 'Dưới danh sách']] },
  { key: 'product', label: 'Chi tiết sản phẩm', path: '@product', zones: [['top', 'Đầu trang'], ['sidebar', 'Cột bên'], ['bottom', 'Dưới mô tả']] },
  { key: 'article', label: 'Mọi bài viết', path: '@article', zones: [['top', 'Đầu trang'], ['sidebar', 'Cột bên'], ['bottom', 'Cuối trang']] },
  { key: 'cart', label: 'Giỏ hàng', path: '/gio-hang', zones: [['main', 'Nội dung']] },
  { key: 'buildpc', label: 'Xây dựng cấu hình', path: '/buildpc', zones: [['top', 'Đầu trang'], ['bottom', 'Cuối trang']] },
];
const FOOTER: [string, string][] = [['footer', 'Chân trang: các cột'], ['footerBottom', 'Chân trang: dòng cuối']];
const isFooter = (pos: string) => pos.startsWith('footer');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function Designer() {
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const { site, reload } = useSite();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [saved, setSaved] = useState<State | null>(null);
  const [now, setNow] = useState<State | null>(null);
  const past = useRef<{ state: State; at: number; what: string }[]>([]);
  const nextId = useRef(-1);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<'blocks' | 'theme'>('blocks');
  const [pick, setPick] = useState<number | null>(null);
  const [adding, setAdding] = useState('');
  const [device, setDevice] = useState<keyof typeof DEVICE_WIDTHS>('Máy tính');
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 1000, h: 600 });
  const [busy, setBusy] = useState(false);
  const code = sp.get('theme') ?? '';
  const pageKey = sp.get('page') ?? 'home';
  const article = articles.find((a) => `bv-${a.id}` === pageKey);
  const page = article
    ? { key: pageKey, label: article.title, path: `/${article.type === 'trang' ? 'trang' : 'tin'}/${article.slug}`, zones: [['main', 'Các khối dưới nội dung bài']] as [string, string][] }
    : (PAGES.find((p) => p.key === pageKey) ?? PAGES[0]);
  const dirty = !!now && !!saved && !same(now, saved);

  const load = async (want: string) => {
    const [t, all] = await Promise.all([api.get<{ themes: Theme[] }>('/api/admin/themes'), api.get<Panel[]>('/api/admin/panels')]);
    const theme = t.themes.find((x) => x.code === want) ?? t.themes.find((x) => x.isActive) ?? t.themes[0];
    if (!theme) throw new Error('Chưa có giao diện nào.');
    // Chỉ giữ khối của giao diện đang sửa; khối của giao diện khác không đụng tới.
    const panels = all.filter((p) => p.themeCode == null || p.themeCode === theme.code);
    setThemes(t.themes);
    setSaved({ theme, panels });
    setNow({ theme, panels });
    past.current = [];
  };
  useEffect(() => {
    setReady(false);
    setPick(null);
    load(code).catch((e) => toast((e as Error).message, 'err'));
  }, [code]);
  useEffect(() => {
    api.get<Article[]>('/api/admin/articles').then(setArticles).catch(() => {});
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  useEffect(() => {
    if (!box) return;
    const ro = new ResizeObserver(() => setSize({ w: box.clientWidth, h: box.clientHeight }));
    ro.observe(box);
    return () => ro.disconnect();
  }, [box]);

  // ---------- Khung xem thử
  const send = (m: object) => frame.current?.contentWindow?.postMessage(m, location.origin);
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (!isDesignMessage(e, frame.current?.contentWindow)) return;
      const d = e.data as { wb2c: string; id?: number | null; area?: string };
      if (d.wb2c === 'design-hello') setReady(true);
      else if (d.wb2c === 'design-pick') {
        setAdding('');
        setPick(d.id ?? null);
        setTab(d.area === 'header' ? 'theme' : 'blocks');
      }
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, []);
  useEffect(() => {
    if (ready && now) send({ wb2c: 'draft', draft: now });
  }, [ready, now]);
  useEffect(() => {
    if (ready) send({ wb2c: 'go', to: page.path });
  }, [ready, page.path]);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => send({ wb2c: 'focus', id: pick ?? 0 }), 150);
    return () => clearTimeout(t);
  }, [ready, pick]);

  if (!now || !saved) return <Loading />;
  const { theme, panels } = now;

  /** what: tên chỗ đang gõ; gõ liên tục cùng một chỗ thì gộp thành một bước hoàn tác. */
  const change = (next: State, what = '') => {
    const last = past.current.at(-1);
    if (last && what && last.what === what && Date.now() - last.at < 800) last.at = Date.now();
    else past.current.push({ state: now, at: Date.now(), what });
    if (past.current.length > 60) past.current.shift();
    setNow(next);
  };
  const undo = () => {
    const last = past.current.pop();
    if (last) setNow(last.state);
  };
  const setPanels = (list: Panel[], what = '') => change({ ...now, panels: list }, what);
  const zone = (pos: string) => panelsFor(panels, isFooter(pos) ? 'all' : page.key, theme.code).filter((p) => p.position === pos);
  /** Đặt lại thứ tự cả vùng theo danh sách mới. */
  const arrange = (list: Panel[], rest = panels) => {
    const order = new Map(list.map((p, i) => [p.id, (i + 1) * 10]));
    return rest.map((p) => (order.has(p.id) && order.get(p.id) !== p.sortOrder ? { ...p, sortOrder: order.get(p.id)! } : p));
  };
  const move = (pos: string, from: number, to: number) => {
    const list = zone(pos);
    if (to < 0 || to >= list.length || from === to) return;
    list.splice(to, 0, ...list.splice(from, 1));
    setPanels(arrange(list));
  };
  const place = (pos: string) => ({ position: pos, pageKey: isFooter(pos) ? 'all' : page.key, themeCode: page.key === 'home' && !isFooter(pos) ? theme.code : null });
  const add = (pos: string, type: string) => {
    const p = newPanel(type, { ...place(pos), id: nextId.current-- });
    setPanels(arrange([...zone(pos), p], [...panels, p]));
    setAdding('');
    setPick(p.id);
  };
  const duplicate = (p: Panel) => {
    const copy = { ...p, id: nextId.current-- };
    const list = zone(p.position);
    list.splice(list.findIndex((x) => x.id === p.id) + 1, 0, copy);
    setPanels(arrange(list, [...panels, copy]));
    setPick(copy.id);
  };
  const remove = (p: Panel) => {
    setPanels(panels.filter((x) => x.id !== p.id));
    if (pick === p.id) setPick(null);
  };
  /** Chuyển chân trang mặc định thành các khối tương đương để sửa. */
  const startFooter = () => {
    const cols = (site?.menus ?? []).filter((m) => m.location === 'footer' && m.parentId === null).sort((a, b) => a.sortOrder - b.sortOrder);
    const span = Math.max(2, Math.floor(8 / Math.max(1, cols.length)));
    const make = (type: string, pos: string, i: number, cfg: Row, title = '') => newPanel(type, { ...place(pos), id: nextId.current--, title, sortOrder: (i + 1) * 10, configJson: JSON.stringify({ ...PANEL_TYPES[type].template, ...cfg }, null, 2) });
    setPanels([...panels, make('footerInfo', 'footer', 0, { showLogo: false, style: { span: 4 } }), ...cols.map((m, i) => make('footerMenu', 'footer', i + 1, { menuId: m.id, style: { span } }, m.label)), ...(zone('footerBottom').length ? [] : [make('copyright', 'footerBottom', 0, {})])]);
  };

  const save = async () => {
    const before = new Map(saved.panels.map((p) => [p.id, p]));
    const keep = new Set(panels.map((p) => p.id));
    setBusy(true);
    try {
      await api.put(`/api/admin/design/${theme.id}`, { theme, panels: panels.filter((p) => !same(p, before.get(p.id))), deleted: saved.panels.filter((p) => !keep.has(p.id)).map((p) => p.id) });
      toast(theme.isActive ? 'Đã lưu, khách thấy ngay' : 'Đã lưu. Bấm Áp dụng ở màn Giao diện để khách thấy giao diện này');
      // Khối mới đổi từ mã tạm sang mã thật nên bỏ chọn nếu đang sửa khối mới.
      if (pick != null && pick < 0) setPick(null);
      await load(theme.code);
      reload();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const leave = () => !dirty || confirm('Bỏ các thay đổi chưa lưu?');
  const go = (k: string, v: string) => {
    if (k === 'theme' && !leave()) return;
    setPick(null);
    setAdding('');
    setSp((p) => (p.set(k, v), p));
  };

  const picked = panels.find((p) => p.id === pick);
  const width = DEVICE_WIDTHS[device];
  const scale = Math.min(1, size.w / width);
  const o = parseJson<ThemeOptions>(theme.optionsJson, {});
  const typesFor = (pos: string) => Object.entries(PANEL_TYPES).filter(([k]) => (isFooter(pos) ? !['hero', 'flashsale', 'productGrid', 'productTabs', 'spotlight', 'categoryMosaic', 'vouchers'].includes(k) : !FOOTER_ONLY.includes(k)));

  return (
    <div className="dz">
      <LinkSuggestions />
      <div className="dz-bar">
        <button className="btn" onClick={() => leave() && nav('/admin/theme')}>
          ← Thoát
        </button>
        <select aria-label="Giao diện" value={theme.code} onChange={(e) => go('theme', e.target.value)}>
          {themes.map((t) => (
            <option key={t.id} value={t.code}>
              {t.isActive ? '● ' : ''}
              {t.name}
            </option>
          ))}
        </select>
        <select aria-label="Trang" value={page.key} onChange={(e) => go('page', e.target.value)}>
          <optgroup label="Mẫu trang">
            {PAGES.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Riêng từng trang, bài viết">
            {[...articles].sort((a, b) => Number(b.type === 'trang') - Number(a.type === 'trang')).map((a) => (
              <option key={a.id} value={`bv-${a.id}`}>
                {a.title}
              </option>
            ))}
          </optgroup>
        </select>
        <div className="tabs">
          {(Object.keys(DEVICE_WIDTHS) as (keyof typeof DEVICE_WIDTHS)[]).map((d) => (
            <button key={d} aria-pressed={d === device} className={d === device ? 'on' : ''} onClick={() => setDevice(d)}>
              {d}
            </button>
          ))}
        </div>
        <span className="dz-end">
          {dirty && <small className="muted">Chưa lưu</small>}
          <button className="btn" disabled={!past.current.length || busy} onClick={undo}>
            Hoàn tác
          </button>
          <button className="btn primary" disabled={!dirty || busy} onClick={save}>
            {busy ? 'Đang lưu…' : 'Lưu'}
          </button>
        </span>
      </div>
      <aside className="dz-side" inert={busy}>
        {picked ? (
          <>
            <div className="dz-head">
              <button className="btn small" onClick={() => setPick(null)}>
                ← Danh sách
              </button>
              <b>{PANEL_TYPES[picked.type]?.label ?? picked.type}</b>
            </div>
            <BlockForm key={picked.id} panel={picked} onChange={(p) => setPanels(panels.map((x) => (x.id === p.id ? p : x)), `khoi${p.id}`)} />
            <div className="form dz-scope">
              <label className="check">
                <input type="checkbox" checked={picked.isActive} onChange={(e) => setPanels(panels.map((x) => (x.id === picked.id ? { ...x, isActive: e.target.checked } : x)))} />
                <span>Hiển thị</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={picked.themeCode == null} onChange={(e) => setPanels(panels.map((x) => (x.id === picked.id ? { ...x, themeCode: e.target.checked ? null : theme.code } : x)))} />
                <span>Dùng cho mọi giao diện</span>
              </label>
            </div>
            <div className="row">
              <button className="btn small" onClick={() => duplicate(picked)}>
                Nhân đôi
              </button>
              <button className="btn small danger" onClick={() => remove(picked)}>
                Xóa khối
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="tabs dz-tabs">
              <button className={tab === 'blocks' ? 'on' : ''} onClick={() => setTab('blocks')}>
                Khối
              </button>
              <button className={tab === 'theme' ? 'on' : ''} onClick={() => setTab('theme')}>
                Giao diện
              </button>
            </div>
            {tab === 'theme'
              ? themeGroups(theme).map((g, i) => (
                  <details key={g.title} className="dz-more" open={i === 0}>
                    <summary>{g.title}</summary>
                    <RecordForm fields={g.fields} row={theme as unknown as Row} onChange={(r) => change({ ...now, theme: r as unknown as Theme }, g.title)} />
                    <RecordForm
                      fields={g.options}
                      row={o as Row}
                      onChange={(r) => change({ ...now, theme: { ...theme, optionsJson: JSON.stringify(Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v != null && v !== false))) } }, `${g.title}+`)}
                    />
                  </details>
                ))
              : [...page.zones, ...FOOTER].map(([pos, label]) => {
                  const list = zone(pos);
                  return (
                    <section key={pos} className="dz-zone">
                      <h4>{label}</h4>
                      {list.map((p, i) => (
                        <div
                          key={p.id}
                          className={`dz-item${p.isActive ? '' : ' off'}`}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('text/plain', `${pos}|${i}`)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const [from, n] = e.dataTransfer.getData('text/plain').split('|');
                            if (from === pos) move(pos, Number(n), i);
                          }}
                        >
                          <button className="dz-name" onClick={() => setPick(p.id)}>
                            <b>{p.title || PANEL_TYPES[p.type]?.label || p.type}</b>
                            <small>
                              {p.title ? PANEL_TYPES[p.type]?.label : ''}
                              {p.pageKey === 'all' && !isFooter(pos) ? ' · mọi trang' : ''}
                            </small>
                          </button>
                          <button className="mini" aria-label="Lên" disabled={i === 0} onClick={() => move(pos, i, i - 1)}>
                            ↑
                          </button>
                          <button className="mini" aria-label="Xuống" disabled={i === list.length - 1} onClick={() => move(pos, i, i + 1)}>
                            ↓
                          </button>
                          <button className="mini" aria-label={p.isActive ? 'Ẩn khối' : 'Hiện khối'} onClick={() => setPanels(panels.map((x) => (x.id === p.id ? { ...x, isActive: !x.isActive } : x)))}>
                            {p.isActive ? '👁' : '🚫'}
                          </button>
                        </div>
                      ))}
                      {pos === 'footer' && !list.length && (
                        <p className="muted">
                          Đang dùng chân trang mặc định.{' '}
                          <button className="btn small primary" onClick={startFooter}>
                            Tùy chỉnh chân trang
                          </button>
                        </p>
                      )}
                      {adding === pos ? (
                        <div className="dz-types">
                          {typesFor(pos).map(([k, t]) => (
                            <button key={k} onClick={() => add(pos, k)}>
                              {t.label}
                            </button>
                          ))}
                          <button className="link" onClick={() => setAdding('')}>
                            Đóng
                          </button>
                        </div>
                      ) : (
                        (pos !== 'footer' || list.length > 0) && (
                          <button className="btn small" onClick={() => setAdding(pos)}>
                            + Thêm khối
                          </button>
                        )
                      )}
                    </section>
                  );
                })}
            {tab === 'blocks' && (
              <p className="muted">
                Bấm vào khối bên phải để sửa. Tên, hotline, địa chỉ ở <Link to="/admin/cau-hinh" onClick={(e) => !leave() && e.preventDefault()}>Cấu hình chung</Link>.
              </p>
            )}
          </>
        )}
      </aside>
      <div className="dz-stage" ref={setBox}>
        <iframe key={theme.code} ref={frame} title="Xem thử" src={`/?xem-theme=${theme.code}`} style={{ width, height: size.h / scale, transform: `scale(${scale})`, marginLeft: Math.max(0, (size.w - width * scale) / 2) }} />
      </div>
    </div>
  );
}
