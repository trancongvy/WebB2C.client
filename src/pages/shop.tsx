import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, qs, tokens } from '../api';
import { Breadcrumb, buyLabel, Loading, ProductCard, ProductImage } from '../components';
import { LeadForm } from '../lead';
import { PanelZone } from '../panels';
import { childrenOf, themeOptions, useSetting, useSite } from '../site';
import { cart, customerStore, optionText, toast, useCart, useCustomer, voucherStore } from '../store';
import type { Article, ArticleSummary, ProductCardData, ProductDetail, ProductList, PublicOrder } from '../types';
import { dateTime, discountPercent, lines, money, ORDER_STATUS, SHIPMENT_STATUS, vietQrUrl } from '../utils';

// ================================================================ Trang chủ
export function HomePage() {
  return (
    <div className="home">
      <PanelZone page="home" position="top" />
      <PanelZone page="home" position="main" />
      <PanelZone page="home" position="bottom" />
    </div>
  );
}

// ================================================================ Danh mục + tìm kiếm
/** Chia khoảng giá theo giá cao nhất của danh mục để ngành nào cũng có mốc hợp lý. */
function priceRanges(max: number): { label: string; min: number; max?: number }[] {
  if (max <= 0) return [];
  const raw = max / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((x) => x * pow).find((x) => x >= raw) ?? raw;
  const short = (v: number) => (v >= 1e9 ? `${v / 1e9} tỷ` : v >= 1e6 ? `${v / 1e6} triệu` : `${v / 1000}K`);
  const out: { label: string; min: number; max?: number }[] = [{ label: `Dưới ${short(step)}`, min: 0, max: step }];
  for (let i = 1; i < 4 && step * i < max; i++) out.push({ label: `${short(step * i)} - ${short(step * (i + 1))}`, min: step * i, max: step * (i + 1) });
  if (max > step * 4) out.push({ label: `Trên ${short(step * 4)}`, min: step * 4 });
  return out;
}

export function CategoryPage() {
  const { slug } = useParams();
  const [sp, setSp] = useSearchParams();
  const { categories } = useSite();
  const [data, setData] = useState<ProductList | null>(null);
  const [error, setError] = useState('');
  const pageSize = 20 * Math.max(1, Number(sp.get('n') ?? 1));
  const brands = (sp.get('brand') ?? '').split(',').filter(Boolean);
  const filters = sp.getAll('f');
  const query = sp.toString();

  useEffect(() => {
    setError('');
    api
      .get<ProductList>(
        '/api/products' +
          qs({
            category: slug,
            q: sp.get('q') ?? undefined,
            discount: sp.get('discount') ?? undefined,
            brand: sp.get('brand') ?? undefined,
            min: sp.get('min') ?? undefined,
            max: sp.get('max') ?? undefined,
            sort: sp.get('sort') ?? undefined,
            f: filters,
            pageSize,
            facets: 1,
          }),
      )
      .then(setData)
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, query]);

  const update = (fn: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp);
    fn(p);
    p.delete('n');
    setSp(p);
  };
  const toggleBrand = (b: string) =>
    update((p) => {
      const set = new Set(brands);
      if (set.has(b)) set.delete(b);
      else set.add(b);
      if (set.size) p.set('brand', [...set].join(','));
      else p.delete('brand');
    });
  const toggleF = (v: string) =>
    update((p) => {
      const all = p.getAll('f');
      p.delete('f');
      (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]).forEach((x) => p.append('f', x));
    });

  if (error) return <div className="box">{error}</div>;
  if (!data) return <Loading />;
  const cat = data.category ?? null;
  const crumbs: { label: string; to?: string }[] = [];
  const seen = new Set<number>();
  for (let c = cat; c && !seen.has(c.id); c = categories.find((x) => x.id === c!.parentId) ?? null) {
    seen.add(c.id);
    crumbs.unshift({ label: c.name, to: `/danh-muc/${c.slug}` });
  }
  if (!cat) crumbs.push({ label: sp.get('q') ? `Tìm kiếm: "${sp.get('q')}"` : 'Sản phẩm' });
  const kids = cat ? childrenOf(categories, cat.id) : [];
  const ranges = priceRanges(data.facets?.priceMax ?? 0);
  const activePrice = ranges.find((r) => String(r.min) === (sp.get('min') ?? '') && String(r.max ?? '') === (sp.get('max') ?? ''));

  return (
    <div>
      <Breadcrumb items={crumbs} />
      <PanelZone page="category" position="top" />
      <div className="with-sidebar at-category">
        <aside className="sidebar">
          <div className="box filter">
            <h4>Lọc sản phẩm</h4>
            {kids.length > 0 && (
              <div className="fgroup">
                <b>Danh mục</b>
                {kids.map((k) => (
                  <Link key={k.id} to={`/danh-muc/${k.slug}`}>
                    {k.icon} {k.name}
                  </Link>
                ))}
              </div>
            )}
            <div className="fgroup">
              <b>Khoảng giá</b>
              {ranges.map((r) => (
                <label key={r.label}>
                  <input
                    type="radio"
                    checked={activePrice?.label === r.label}
                    onChange={() =>
                      update((p) => {
                        p.set('min', String(r.min));
                        if (r.max != null) p.set('max', String(r.max));
                        else p.delete('max');
                      })
                    }
                  />
                  {r.label}
                </label>
              ))}
              {activePrice && (
                <a href="#" onClick={(e) => (e.preventDefault(), update((p) => (p.delete('min'), p.delete('max'))))}>
                  Bỏ lọc giá
                </a>
              )}
            </div>
            {data.facets && data.facets.brands.length > 0 && (
              <div className="fgroup">
                <b>Thương hiệu</b>
                {data.facets.brands.map((b) => (
                  <label key={b.slug}>
                    <input type="checkbox" checked={brands.includes(b.slug)} onChange={() => toggleBrand(b.slug)} />
                    {b.name} <small>({b.count})</small>
                  </label>
                ))}
              </div>
            )}
            {data.facets?.attributes.map((a) => (
              <div className="fgroup" key={a.name}>
                <b>{a.name}</b>
                {a.values.map((v) => {
                  const key = `${a.name}:${v.value}`;
                  return (
                    <label key={key}>
                      <input type="checkbox" checked={filters.includes(key)} onChange={() => toggleF(key)} />
                      {v.value} <small>({v.count})</small>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
          <PanelZone page="category" position="sidebar" />
        </aside>
        <div className="content">
          {cat?.bannerUrl && <img className="cat-banner" src={cat.bannerUrl} alt={cat.name} />}
          <div className="box">
            <div className="list-head">
              <h1>{cat?.name ?? (sp.get('q') ? `Kết quả cho "${sp.get('q')}"` : sp.get('discount') ? 'Sản phẩm khuyến mãi' : 'Tất cả sản phẩm')}</h1>
              <span className="muted">Tổng {data.total} sản phẩm</span>
              <div className="sort">
                {[
                  ['', 'Nổi bật'],
                  ['price-asc', 'Giá tăng dần'],
                  ['price-desc', 'Giá giảm dần'],
                  ['view', 'Phổ biến'],
                  ['new', 'Mới nhất'],
                ].map(([v, l]) => (
                  <button key={v} className={(sp.get('sort') ?? '') === v ? 'on' : ''} onClick={() => update((p) => (v ? p.set('sort', v) : p.delete('sort')))}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {data.items.length === 0 ? (
              <p className="muted center">Không có sản phẩm phù hợp.</p>
            ) : (
              <div className="grid grid-list">
                {data.items.map((p) => (
                  <ProductCard key={p.id} p={p} />
                ))}
              </div>
            )}
            {data.items.length < data.total && (
              <div className="center">
                <button className="btn outline" onClick={() => setSp((p) => (p.set('n', String(pageSize / 20 + 1)), p))}>
                  TẢI THÊM ({data.total - data.items.length} sản phẩm)
                </button>
              </div>
            )}
          </div>
          {cat?.description && <div className="box rich" dangerouslySetInnerHTML={{ __html: cat.description }} />}
          <PanelZone page="category" position="bottom" />
        </div>
      </div>
    </div>
  );
}

// ================================================================ Chi tiết sản phẩm
export function ProductPage() {
  const o = themeOptions(useSite().site?.theme);
  const { slug } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState<{ product: ProductDetail; breadcrumb: { name: string; slug: string }[]; related: ProductCardData[] } | null>(null);
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const [tab, setTab] = useState<'desc' | 'spec'>('desc');
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [form, setForm] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    setD(null);
    setErr('');
    setImg(0);
    setQty(1);
    setChosen({});
    setForm(false);
    api.get<typeof d>(`/api/products/${slug}`).then(setD).catch(() => setErr('Không tìm thấy sản phẩm'));
  }, [slug]);
  if (err) return <div className="box">{err}</div>;
  if (!d) return <Loading />;
  const p = d.product;
  const images = [p.imageUrl, ...lines(p.images)].filter(Boolean) as string[];
  const off = discountPercent(p.price, p.oldPrice);
  const add = p.options.reduce((sum, g) => sum + (g.values.find((v) => v.label === chosen[g.name])?.add ?? 0), 0);
  const missing = p.options.find((g) => !chosen[g.name]);
  const viaCart = p.saleMode === 'cart' || p.saleMode === 'digital';
  const buy = (goCart: boolean) => {
    if (missing) return toast(`Vui lòng chọn ${missing.name}`, 'err');
    cart.add(p, qty, undefined, p.options.length ? chosen : undefined, add);
    if (goCart) nav('/gio-hang');
  };
  return (
    <div>
      <Breadcrumb items={[...d.breadcrumb.map((c) => ({ label: c.name, to: `/danh-muc/${c.slug}` })), { label: p.name }]} />
      <PanelZone page="product" position="top" />
      <div className="with-sidebar right at-product">
        <div className="content">
          <div className="box product-detail">
            <div className="pd-gallery">
              <ProductImage src={images[img]} icon={p.categoryIcon} name={p.name} size="lg" />
              {images.length > 1 && (
                <div className="thumbs">
                  {images.map((src, i) => (
                    <img key={src} src={src} className={i === img ? 'on' : ''} onClick={() => setImg(i)} alt="" />
                  ))}
                </div>
              )}
            </div>
            <div className="pd-info">
              <h1>{p.name}</h1>
              <div className="muted">
                Mã SP: <b>{p.sku}</b>
                {p.brand && <> · Thương hiệu: <b>{p.brand}</b></>}
                {p.warranty && <> · Bảo hành: <b>{p.warranty}</b></>}
                {viaCart && p.saleMode !== 'digital' && ' · '}
                {!viaCart || p.saleMode === 'digital' ? null : p.stock > 0 ? <span className="in-stock">Còn hàng</span> : <span className="out-stock">Liên hệ</span>}
              </div>
              <div className="pd-price">
                <b>{money(p.price + add)}</b>
                {p.saleMode === 'booking' && <span className="muted">/ khách</span>}
                {off > 0 && (
                  <>
                    <s>{money((p.oldPrice ?? 0) + add)}</s>
                    <span className="pc-off">-{off}%</span>
                  </>
                )}
              </div>
              {p.summary && (
                <ul className="pd-summary">
                  {lines(p.summary).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              )}
              {p.promotion && (
                <div className="promo">
                  <b>🎁 Khuyến mãi</b>
                  <ol>
                    {lines(p.promotion).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
              {p.options.map((g) => (
                <div className="pd-option" key={g.name}>
                  <span>
                    {g.name}: <b>{chosen[g.name] ?? 'chưa chọn'}</b>
                  </span>
                  <div>
                    {g.values.map((v) => (
                      <button key={v.label} type="button" aria-pressed={chosen[g.name] === v.label} className={chosen[g.name] === v.label ? 'on' : ''} onClick={() => setChosen({ ...chosen, [g.name]: v.label })}>
                        {v.color && <i style={{ background: v.color }} />}
                        {v.label}
                        {v.add > 0 && <small>+{money(v.add)}</small>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {viaCart ? (
                <div className="pd-buy">
                  {p.saleMode !== 'digital' && (
                    <div className="qty">
                      <button aria-label="Giảm" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                      <input aria-label="Số lượng" value={qty} onChange={(e) => setQty(Math.min(999, Math.max(1, Number(e.target.value) || 1)))} />
                      <button aria-label="Tăng" onClick={() => setQty(Math.min(999, qty + 1))}>+</button>
                    </div>
                  )}
                  <button className="btn primary big" onClick={() => buy(true)}>
                    {p.saleMode === 'digital' ? 'Đăng ký học ngay' : 'Mua ngay'}
                  </button>
                  <button className="btn outline big" onClick={() => buy(false)}>
                    Thêm vào giỏ
                  </button>
                </div>
              ) : form ? (
                <LeadForm type={p.saleMode as 'booking' | 'lead'} productId={p.id} optionText={optionText(chosen)} />
              ) : (
                <div className="pd-buy">
                  <button className="btn primary big" onClick={() => setForm(true)}>
                    {buyLabel(p)}
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="box">
            <div className="tabs">
              <button className={tab === 'desc' ? 'on' : ''} onClick={() => setTab('desc')}>
                Mô tả sản phẩm
              </button>
              <button className={tab === 'spec' ? 'on' : ''} onClick={() => setTab('spec')}>
                Thông số kỹ thuật
              </button>
            </div>
            {tab === 'desc' ? (
              <div className="rich" dangerouslySetInnerHTML={{ __html: p.description ?? '' }} />
            ) : (
              <table className="spec">
                <tbody>
                  {p.attributes.map((a) => (
                    <tr key={a.name}>
                      <th>{a.name}</th>
                      <td>{a.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {d.related.length > 0 && !o.hideRelated && (
            <section className="box">
              <div className="box-head">
                <h3>Sản phẩm tương tự</h3>
              </div>
              <div className="hscroll">
                {d.related.map((x) => (
                  <ProductCard key={x.id} p={x} />
                ))}
              </div>
            </section>
          )}
          <PanelZone page="product" position="bottom" />
        </div>
        <aside className="sidebar">
          <div className="box spec-side">
            <h4>Thông số nổi bật</h4>
            <table className="spec">
              <tbody>
                {p.attributes.slice(0, 8).map((a) => (
                  <tr key={a.name}>
                    <th>{a.name}</th>
                    <td>{a.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PanelZone page="product" position="sidebar" />
        </aside>
      </div>
    </div>
  );
}

// ================================================================ Giỏ hàng + thanh toán
function useShipping(subtotal: number) {
  const fee = Number(useSetting('shippingFee') || 0);
  const free = Number(useSetting('freeShipThreshold') || 0);
  return free > 0 && subtotal >= free ? 0 : fee;
}

export function CartPage() {
  const items = useCart();
  const customer = useCustomer();
  const nav = useNavigate();
  const subtotal = items.reduce((s, l) => s + l.price * l.quantity, 0);
  const noShipping = items.length > 0 && items.every((l) => l.saleMode === 'digital');
  const shipFee = useShipping(subtotal);
  const ship = noShipping ? 0 : shipFee;
  const [code, setCode] = useState(voucherStore.get());
  const [voucher, setVoucher] = useState<{ code: string; title: string; discount: number; at: number } | null>(null);
  const [vErr, setVErr] = useState('');
  // Đổi giỏ hàng thì mức giảm có thể đổi: chỉ tính voucher đã kiểm tra trên đúng số tiền hiện tại.
  const active = voucher && voucher.at === subtotal ? voucher : null;
  const discount = active?.discount ?? 0;
  const applyVoucher = async (c = code) => {
    setVErr('');
    setVoucher(null);
    if (!c.trim()) return;
    try {
      const v = await api.post<{ code: string; title: string; discount: number }>('/api/vouchers/check', { code: c, subtotal, noShipping });
      setVoucher({ ...v, at: subtotal });
      voucherStore.set(v.code);
    } catch (e) {
      setVErr((e as Error).message);
    }
  };
  useEffect(() => {
    if (voucher && voucher.at !== subtotal && subtotal > 0) applyVoucher(voucher.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);
  const [f, setF] = useState({
    customerName: customer?.fullName ?? '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
    province: '',
    note: '',
    paymentMethod: 'COD',
    invoiceRequested: false,
    invoiceCompany: '',
    invoiceTaxCode: '',
    invoiceAddress: '',
    invoiceEmail: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!items.length)
    return (
      <div className="box center empty-cart">
        <div style={{ fontSize: 64 }}>🛒</div>
        <p>Giỏ hàng của bạn đang trống.</p>
        <Link to="/" className="btn primary">
          Tiếp tục mua sắm
        </Link>
        <PanelZone page="cart" position="main" />
      </div>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const r = await api.post<{ code: string }>('/api/orders', { ...f, items: items.map((l) => ({ productId: l.productId, quantity: l.quantity, buildName: l.buildName, options: l.options, price: l.price })), voucherCode: active?.code });
      cart.clear();
      voucherStore.set('');
      nav(`/dat-hang-thanh-cong/${r.code}?phone=${encodeURIComponent(f.phone)}`);
    } catch (e) {
      const repriced = e instanceof ApiError && e.status === 409 ? (e.data as { repriced?: Parameters<typeof cart.reprice>[0] })?.repriced : undefined;
      if (repriced) cart.reprice(repriced);
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });

  return (
    <div>
      <Breadcrumb items={[{ label: 'Giỏ hàng' }]} />
      <form className="cart-layout" onSubmit={submit}>
        <div className="box">
          <h3>Giỏ hàng ({items.length} sản phẩm)</h3>
          <table className="cart-table">
            <tbody>
              {items.map((l, i) => (
                <tr key={`${l.productId}-${l.buildName ?? ''}-${optionText(l.options)}`}>
                  <td style={{ width: 80 }}>
                    <ProductImage src={l.imageUrl} icon={l.icon} name={l.name} size="sm" />
                  </td>
                  <td>
                    <Link to={`/san-pham/${l.slug}`}>{l.name}</Link>
                    {l.options && <div className="muted small">{optionText(l.options)}</div>}
                    {l.buildName && <div className="tag">🛠️ {l.buildName}</div>}
                    <div className="price">{money(l.price)}</div>
                  </td>
                  <td>
                    <div className="qty">
                      <button type="button" onClick={() => cart.setQty(i, l.quantity - 1)}>
                        −
                      </button>
                      <input value={l.quantity} onChange={(e) => cart.setQty(i, Number(e.target.value) || 1)} />
                      <button type="button" onClick={() => cart.setQty(i, l.quantity + 1)}>
                        +
                      </button>
                    </div>
                  </td>
                  <td className="price">{money(l.price * l.quantity)}</td>
                  <td>
                    <button type="button" className="link danger" onClick={() => cart.remove(i)}>
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>Thông tin nhận hàng</h3>
          <div className="form grid-2">
            <label>
              Họ tên *<input required value={f.customerName} onChange={set('customerName')} />
            </label>
            <label>
              Số điện thoại *<input required value={f.phone} onChange={set('phone')} />
            </label>
            <label>
              Email
              <input type="email" value={f.email} onChange={set('email')} />
            </label>
            <label>
              Tỉnh / Thành phố
              <input value={f.province} onChange={set('province')} />
            </label>
            {!noShipping && (
              <label className="span-2">
                Địa chỉ nhận hàng *<input required value={f.address} onChange={set('address')} />
              </label>
            )}
            <label className="span-2">
              Ghi chú
              <textarea rows={2} value={f.note} onChange={set('note')} />
            </label>
            <label className="check span-2">
              <input type="checkbox" checked={f.invoiceRequested} onChange={set('invoiceRequested')} /> Yêu cầu xuất hóa đơn VAT
            </label>
            {f.invoiceRequested && (
              <>
                <label>
                  Tên công ty *<input required value={f.invoiceCompany} onChange={set('invoiceCompany')} />
                </label>
                <label>
                  Mã số thuế *<input required value={f.invoiceTaxCode} onChange={set('invoiceTaxCode')} />
                </label>
                <label>
                  Địa chỉ công ty
                  <input value={f.invoiceAddress} onChange={set('invoiceAddress')} />
                </label>
                <label>
                  Email nhận hóa đơn
                  <input value={f.invoiceEmail} onChange={set('invoiceEmail')} />
                </label>
              </>
            )}
          </div>
        </div>
        <div className="box cart-summary">
          <h3>Hình thức thanh toán</h3>
          <label className="check">
            <input type="radio" checked={f.paymentMethod === 'COD'} onChange={() => setF({ ...f, paymentMethod: 'COD' })} /> Thanh toán khi nhận hàng (COD)
          </label>
          <label className="check">
            <input type="radio" checked={f.paymentMethod === 'BANK'} onChange={() => setF({ ...f, paymentMethod: 'BANK' })} /> Chuyển khoản ngân hàng (QR)
          </label>
          <h3>Mã giảm giá</h3>
          <div className="voucher-input">
            <input placeholder="Nhập mã" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyVoucher())} />
            <button type="button" className="btn outline" onClick={() => applyVoucher()}>
              Áp dụng
            </button>
          </div>
          {vErr && <div className="err">{vErr}</div>}
          {active && <div className="ok-note">Đã áp dụng {active.code}: {active.title}</div>}
          <div className="sum-row">
            <span>Tạm tính</span>
            <b>{money(subtotal)}</b>
          </div>
          <div className="sum-row">
            <span>Phí vận chuyển</span>
            <b>{ship ? money(ship) : 'Miễn phí'}</b>
          </div>
          {discount > 0 && (
            <div className="sum-row">
              <span>Giảm giá</span>
              <b>-{money(discount)}</b>
            </div>
          )}
          <div className="sum-row total">
            <span>Tổng cộng</span>
            <b>{money(subtotal + ship - discount)}</b>
          </div>
          {err && <div className="err">{err}</div>}
          <button className="btn primary block big" disabled={busy}>
            {busy ? 'Đang đặt hàng…' : 'ĐẶT HÀNG'}
          </button>
          <p className="muted small">Giá và phí vận chuyển được máy chủ tính lại khi đặt hàng.</p>
        </div>
      </form>
    </div>
  );
}

// ================================================================ Đơn hàng: xác nhận + tra cứu
export function OrderView({ o }: { o: PublicOrder }) {
  const qr = o.paymentQrImage ?? (o.paymentMethod === 'BANK' && o.paymentStatus !== 'paid' ? vietQrUrl(o.bank?.bin, o.bank?.account, o.bank?.name, o.total, o.code) : null);
  return (
    <div className="order-view">
      <div className="ov-head">
        <div>
          Mã đơn: <b>{o.code}</b> · {dateTime(o.createdAt)}
          {o.cdtOrderNumber && <> · Số đơn hàng: <b>{o.cdtOrderNumber}</b></>}
        </div>
        <span className={`status st-${o.status}`}>{ORDER_STATUS[o.status] ?? o.status}</span>
      </div>
      {o.cdtStatusName && <div className="muted">Tiến độ xử lý: {o.cdtStatusName}</div>}
      <div className="steps">
        {['pending', 'confirmed', 'processing', 'shipping', 'delivered', 'completed'].map((s) => {
          const done = o.histories.some((h) => h.toStatus === s);
          return (
            <div key={s} className={done ? 'done' : ''}>
              <i />
              {ORDER_STATUS[s]}
            </div>
          );
        })}
      </div>
      <table className="cart-table">
        <tbody>
          {o.items.map((i, k) => (
            <tr key={k}>
              <td>
                {i.name}
                {i.optionText && <div className="muted small">{i.optionText}</div>}
                {i.buildName && <div className="tag">🛠️ {i.buildName}</div>}
              </td>
              <td>x{i.quantity}</td>
              <td className="price">{money(i.lineTotal)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={2}>Phí vận chuyển</td>
            <td>{money(o.shippingFee)}</td>
          </tr>
          {o.discount > 0 && (
            <tr>
              <td colSpan={2}>Giảm giá {o.voucherCode && `(${o.voucherCode})`}</td>
              <td>-{money(o.discount)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={2}>
              <b>Tổng cộng</b>
            </td>
            <td className="price">
              <b>{money(o.total)}</b>
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        Người nhận: <b>{o.customerName}</b> · {o.phone} · {o.address}
        {o.province ? `, ${o.province}` : ''}
      </p>
      <p>
        Thanh toán: <b>{o.paymentMethod === 'BANK' ? 'Chuyển khoản' : 'Khi nhận hàng'}</b> · {o.paymentStatus === 'paid' ? '✅ Đã thanh toán' : 'Chưa thanh toán'}
      </p>
      {qr && (
        <div className="qr">
          <img src={qr} alt="QR chuyển khoản" />
          <small>Quét mã để chuyển khoản. Nội dung: {o.code}</small>
        </div>
      )}
      {o.shipments.length > 0 && (
        <>
          <h4>Giao hàng</h4>
          {o.shipments.map((s, k) => (
            <div key={k}>
              🚚 {s.carrier} {s.trackingCode && `- Mã vận đơn ${s.trackingCode}`} · <b>{SHIPMENT_STATUS[s.status] ?? s.status}</b>
            </div>
          ))}
        </>
      )}
      <h4>Lịch sử</h4>
      <ul className="timeline">
        {o.histories.map((h, k) => (
          <li key={k}>
            <small>{dateTime(h.at)}</small> <b>{ORDER_STATUS[h.toStatus] ?? h.toStatus}</b> {h.note && `- ${h.note}`}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OrderSuccessPage() {
  const { code } = useParams();
  const [sp] = useSearchParams();
  const [o, setO] = useState<PublicOrder | null>(null);
  useEffect(() => {
    api.get<PublicOrder>(`/api/orders/track${qs({ code, phone: sp.get('phone') })}`).then(setO);
  }, [code, sp]);
  return (
    <div className="box">
      <h2 className="ok-title">🎉 Đặt hàng thành công!</h2>
      <p>Cảm ơn bạn. Nhân viên sẽ gọi xác nhận trong thời gian sớm nhất. Lưu lại mã đơn để tra cứu.</p>
      {o ? <OrderView o={o} /> : <Loading />}
      <Link to="/" className="btn primary">
        Tiếp tục mua sắm
      </Link>
    </div>
  );
}

export function TrackOrderPage() {
  const [sp, setSp] = useSearchParams();
  const [code, setCode] = useState(sp.get('code') ?? '');
  const [phone, setPhone] = useState(sp.get('phone') ?? '');
  const [o, setO] = useState<PublicOrder | null>(null);
  const [err, setErr] = useState('');
  const search = async (c: string, p: string) => {
    setErr('');
    setO(null);
    try {
      setO(await api.get<PublicOrder>(`/api/orders/track${qs({ code: c, phone: p })}`));
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  useEffect(() => {
    if (sp.get('code') && sp.get('phone')) search(sp.get('code')!, sp.get('phone')!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="box narrow">
      <h2>Tra cứu đơn hàng</h2>
      <form
        className="form inline"
        onSubmit={(e) => {
          e.preventDefault();
          setSp({ code, phone });
          search(code, phone);
        }}
      >
        <input required placeholder="Mã đơn (WEB-...)" value={code} onChange={(e) => setCode(e.target.value)} />
        <input required placeholder="Số điện thoại đặt hàng" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button className="btn primary">Tra cứu</button>
      </form>
      {err && <div className="err">{err}</div>}
      {o && <OrderView o={o} />}
    </div>
  );
}

// ================================================================ Bài viết
const ARTICLE_TYPES: Record<string, string> = { 'tin-tuc': 'Tin tức', 'khuyen-mai': 'Chương trình khuyến mãi', 'chinh-sach': 'Chính sách' };

export function ArticleListPage() {
  const { type = 'tin-tuc' } = useParams();
  const [items, setItems] = useState<ArticleSummary[] | null>(null);
  useEffect(() => {
    api.get<{ items: ArticleSummary[] }>(`/api/articles${qs({ type, pageSize: 30 })}`).then((r) => setItems(r.items));
  }, [type]);
  return (
    <div>
      <Breadcrumb items={[{ label: ARTICLE_TYPES[type] ?? type }]} />
      <div className="with-sidebar right at-article">
        <div className="content box">
          <h1>{ARTICLE_TYPES[type] ?? type}</h1>
          {!items ? (
            <Loading />
          ) : (
            <div className="article-list">
              {items.map((a) => (
                <Link key={a.id} to={`/tin/${a.slug}`} className="article-row">
                  {a.thumbnail ? <img src={a.thumbnail} alt="" /> : <div className="article-ph">📰</div>}
                  <div>
                    <b>{a.title}</b>
                    <p>{a.summary}</p>
                    <small className="muted">{dateTime(a.publishedAt)}</small>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
        <aside className="sidebar">
          <PanelZone page="article" position="sidebar" />
        </aside>
      </div>
    </div>
  );
}

export function ArticlePage({ staticPage }: { staticPage?: boolean }) {
  const { slug } = useParams();
  const [a, setA] = useState<Article | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    setA(null);
    api.get<Article>(`/api/articles/${slug}`).then(setA).catch(() => setErr('Không tìm thấy trang'));
  }, [slug]);
  if (err) return <div className="box">{err}</div>;
  if (!a) return <Loading />;
  return (
    <div>
      <Breadcrumb items={staticPage ? [{ label: a.title }] : [{ label: ARTICLE_TYPES[a.type] ?? a.type, to: `/bai-viet/${a.type}` }, { label: a.title }]} />
      <PanelZone page="article" position="top" />
      <div className="with-sidebar right at-article">
        <article className="content box">
          <h1>{a.title}</h1>
          {!staticPage && <small className="muted">{dateTime(a.publishedAt)} · {a.views} lượt xem</small>}
          {a.summary && <p className="lead">{a.summary}</p>}
          <div className="rich" dangerouslySetInnerHTML={{ __html: a.content ?? '' }} />
        </article>
        <aside className="sidebar">
          <PanelZone page="article" position="sidebar" />
        </aside>
      </div>
      <PanelZone page={`bv-${a.id}`} position="main" exact />
      <PanelZone page="article" position="bottom" />
    </div>
  );
}

// ================================================================ Tài khoản khách hàng
export function AccountPage() {
  const customer = useCustomer();
  const nav = useNavigate();
  const [orders, setOrders] = useState<PublicOrder[] | null>(null);
  const [builds, setBuilds] = useState<{ id: number; name: string; itemsJson: string; createdAt: string }[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [prof, setProf] = useState({ fullName: customer?.fullName ?? '', phone: customer?.phone ?? '', email: customer?.email ?? '', address: customer?.address ?? '' });
  useEffect(() => {
    if (!customer) return;
    api.get<PublicOrder[]>('/api/me/orders').then(setOrders).catch(() => setOrders([]));
    api.get<typeof builds>('/api/me/builds').then(setBuilds).catch(() => {});
  }, [customer]);
  const openOrder = useMemo(() => orders?.find((o) => o.code === open), [orders, open]);
  if (!customer) return <div className="box">Vui lòng đăng nhập để xem tài khoản.</div>;
  return (
    <div className="account">
      <div className="box">
        <h3>Thông tin tài khoản</h3>
        <form
          className="form grid-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              customerStore.set(await api.put('/api/me', prof));
              toast('Đã lưu thông tin');
            } catch (err) {
              toast((err as Error).message, 'err');
            }
          }}
        >
          <label>
            Họ tên
            <input value={prof.fullName} onChange={(e) => setProf({ ...prof, fullName: e.target.value })} />
          </label>
          <label>
            Số điện thoại
            {customer.canEditPhone ? (
              <input type="tel" value={prof.phone} onChange={(e) => setProf({ ...prof, phone: e.target.value })} />
            ) : (
              <input value={customer.phone} disabled />
            )}
          </label>
          <label>
            Email
            <input value={prof.email} onChange={(e) => setProf({ ...prof, email: e.target.value })} />
          </label>
          <label>
            Địa chỉ
            <input value={prof.address} onChange={(e) => setProf({ ...prof, address: e.target.value })} />
          </label>
          <div>
            <button className="btn primary">Lưu</button>{' '}
            <button
              type="button"
              className="btn"
              onClick={() => {
                tokens.setCustomer(null);
                customerStore.set(null);
                nav('/');
              }}
            >
              Đăng xuất
            </button>
          </div>
        </form>
      </div>
      <div className="box" hidden={!builds.length}>
        <h3>Cấu hình đã lưu</h3>
        {builds.length === 0 && <p className="muted">Chưa có cấu hình nào. Vào trang Xây dựng cấu hình để lưu.</p>}
        {builds.map((b) => (
          <div key={b.id} className="row-between">
            <span>
              🛠️ <b>{b.name}</b> <small className="muted">{dateTime(b.createdAt)}</small>
            </span>
            <span>
              <Link to={`/buildpc?saved=${b.id}`}>Mở</Link>{' '}
              <button
                className="link danger"
                onClick={async () => {
                  await api.del(`/api/me/builds/${b.id}`);
                  setBuilds(builds.filter((x) => x.id !== b.id));
                }}
              >
                Xóa
              </button>
            </span>
          </div>
        ))}
      </div>
      <div className="box">
        <h3>Đơn hàng của tôi</h3>
        <p className="muted small">
          Gồm các đơn đặt khi đã đăng nhập. Đơn đặt lúc chưa đăng nhập xem ở <Link to="/tra-cuu-don">Tra cứu đơn hàng</Link> bằng mã đơn và số điện thoại.
        </p>
        {!orders ? (
          <Loading />
        ) : orders.length === 0 ? (
          <p className="muted">Chưa có đơn hàng.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày đặt</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.code} onClick={() => setOpen(o.code === open ? null : o.code)} className="clickable">
                  <td>{o.code}</td>
                  <td>{dateTime(o.createdAt)}</td>
                  <td>{money(o.total)}</td>
                  <td>
                    <span className={`status st-${o.status}`}>{ORDER_STATUS[o.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {openOrder && <OrderView o={openOrder} />}
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="box center">
      <h2>404 - Không tìm thấy trang</h2>
      <Link to="/">Về trang chủ</Link>
    </div>
  );
}

// ================================================================ Liên hệ
export function ContactPage() {
  const { site } = useSite();
  const s = site?.settings ?? {};
  return (
    <div>
      <Breadcrumb items={[{ label: 'Liên hệ' }]} />
      <div className="grid-2 contact">
        <div className="box">
          <h1>Liên hệ</h1>
          <p>📍 {s.address}</p>
          <p>
            📞 <a href={`tel:${(s.hotline ?? '').replace(/\s/g, '')}`}>{s.hotline}</a>
          </p>
          <p>
            ✉️ <a href={`mailto:${s.email}`}>{s.email}</a>
          </p>
          <p>🕘 {s.workingHours}</p>
        </div>
        <div className="box">
          <h3>Gửi lời nhắn</h3>
          <LeadForm type="contact" />
        </div>
      </div>
    </div>
  );
}
