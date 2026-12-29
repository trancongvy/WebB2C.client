import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from './api';
import { BannerBox, buyLabel, Countdown, emojis, ProductCard, ProductImage, type Banner } from './components';
import { useDraft } from './design';
import { CategoryMenu, SearchBox, SmartLink } from './layout';
import { childrenOf, usePanels, useSite } from './site';
import { toast, voucherStore } from './store';
import type { ArticleSummary, Panel, ProductCardData, ProductList } from './types';
import { lines, money, parseJson } from './utils';

type Cfg = Record<string, unknown>;

/** Danh sách loại panel: admin dùng để chọn loại và nạp cấu hình mẫu. */
export const PANEL_TYPES: Record<string, { label: string; template: Cfg }> = {
  hero: {
    label: 'Banner lớn đầu trang (kiểu theo theme)',
    template: { layout: '', slides: [{ image: '', title: 'Tiêu đề', subtitle: 'Mô tả', emoji: '🎁', link: '/tim-kiem', button: 'Xem ngay' }], sideBanners: [{ image: '', title: 'Banner phụ', emoji: '✨', link: '/' }] },
  },
  usp: { label: 'Dải cam kết / tiện ích', template: { items: [{ icon: '🚚', text: 'Giao nhanh' }] } },
  categoryChips: { label: 'Danh mục (kiểu ô theo theme)', template: { source: 'all', items: [] } },
  categoryMosaic: { label: 'Danh mục dạng khảm ảnh lớn', template: { limit: 5 } },
  flashsale: { label: 'Flash sale có đếm ngược', template: { endAt: new Date(Date.now() + 3 * 86400000).toISOString(), source: 'discount', categorySlug: '', limit: 10 } },
  productGrid: { label: 'Khối sản phẩm', template: { categoryIndex: 0, categorySlug: '', source: '', limit: 10, display: 'grid', badges: [], showChildren: true, sort: 'featured' } },
  productTabs: { label: 'Sản phẩm theo thẻ danh mục', template: { limit: 10, tabs: 5 } },
  spotlight: { label: 'Sản phẩm tiêu điểm', template: { source: 'featured', categorySlug: '', index: 0 } },
  banners: { label: 'Hàng banner', template: { columns: 3, items: [{ image: '', title: 'Banner', subtitle: '', emoji: '🎁', link: '/', bg: '' }] } },
  vouchers: { label: 'Mã giảm giá', template: { limit: 4 } },
  brands: { label: 'Thương hiệu', template: {} },
  story: { label: 'Câu chuyện thương hiệu', template: { text: 'Nội dung', emoji: '🌿', image: '', link: '/trang/gioi-thieu', button: 'Tìm hiểu thêm', reverse: false } },
  stats: { label: 'Con số nổi bật', template: { items: [{ value: '100%', label: 'hàng chính hãng' }] } },
  articles: { label: 'Danh sách bài viết', template: { articleType: 'tin-tuc', limit: 3 } },
  newsletter: { label: 'Đăng ký nhận tin', template: { placeholder: 'Nhập email của bạn' } },
  showrooms: { label: 'Hệ thống cửa hàng', template: { items: [{ name: 'Cửa hàng', address: '', phone: '', hours: '' }] } },
  html: { label: 'Nội dung HTML / thư mục HTML', template: { html: '<p>Nội dung</p>', width: '' } },
  features: { label: 'Các ô điểm nổi bật', template: { columns: 3, items: [{ icon: '🚀', title: 'Nhanh', text: 'Mô tả ngắn', link: '' }, { icon: '🛡️', title: 'An tâm', text: 'Mô tả ngắn', link: '' }, { icon: '💬', title: 'Tận tâm', text: 'Mô tả ngắn', link: '' }] } },
  gallery: { label: 'Bộ ảnh / logo đối tác', template: { columns: 4, ratio: '1/1', items: [{ image: '', caption: '', link: '' }] } },
  video: { label: 'Video (YouTube hoặc MP4)', template: { url: '', poster: '' } },
  faq: { label: 'Hỏi đáp', template: { items: [{ question: 'Câu hỏi?', answer: 'Trả lời.' }] } },
  testimonials: { label: 'Khách hàng nói gì', template: { columns: 3, items: [{ text: 'Rất hài lòng.', name: 'Tên khách', role: '', image: '' }] } },
  map: { label: 'Bản đồ', template: { address: '', height: 360 } },
  spacer: { label: 'Khoảng trống', template: { height: 40, line: false } },
  footerInfo: { label: 'Thông tin cửa hàng', template: { showLogo: true, text: '', showAddress: true, showContact: true, showHours: true, showSocial: true } },
  footerMenu: { label: 'Cột liên kết', template: { menuId: null, items: [] } },
  copyright: { label: 'Dòng bản quyền', template: { text: '© {nam} {ten}' } },
};

export const PANEL_PAGES: Record<string, string> = {
  home: 'Trang chủ',
  category: 'Trang danh mục / tìm kiếm',
  product: 'Trang chi tiết sản phẩm',
  article: 'Trang bài viết',
  buildpc: 'Trang xây dựng cấu hình',
  cart: 'Trang giỏ hàng',
  all: 'Mọi trang (gồm chân trang)',
};
export const PANEL_POSITIONS: Record<string, string> = { top: 'Đầu trang', main: 'Nội dung chính', sidebar: 'Cột bên', bottom: 'Cuối trang', footer: 'Chân trang: các cột', footerBottom: 'Chân trang: dòng cuối' };

function Section({ title, more, extra, className = '', children }: { title?: ReactNode; more?: string; extra?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`box panel ${className}`}>
      {title && (
        <div className="box-head">
          <h2>
            <span>{title}</span>
          </h2>
          {extra}
          {more && (
            <Link to={more} className="more">
              Xem tất cả
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

// ---------------------------------------------------------------- Hero: 6 bố cục theo theme
function Hero({ c }: { c: Cfg }) {
  const { site, categories } = useSite();
  const slides = (c.slides as Banner[]) ?? [];
  const side = (c.sideBanners as Banner[]) ?? [];
  const layout = (c.layout as string) || site?.theme.heroLayout || 'side';
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const rotates = layout !== 'search';
  const wait = Number(c.seconds) || 6;
  const minHeight = Number(c.height) || undefined;
  useEffect(() => {
    if (slides.length < 2 || paused || !rotates || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), wait * 1000);
    return () => clearInterval(t);
  }, [slides.length, paused, rotates, wait]);
  if (!slides.length) return null;

  if (layout === 'search') {
    const s = slides[0];
    return (
      <div className="hero hero-search bleed">
        <BannerBox b={{ ...s, link: undefined, button: undefined }} />
        <div className="container hero-search-box">
          <SearchBox placeholder={(c.placeholder as string) || 'Tìm sản phẩm, dịch vụ…'} />
          <div className="hero-tags">
            {childrenOf(categories, null)
              .slice(0, 5)
              .map((k) => (
                <Link key={k.id} to={`/danh-muc/${k.slug}`}>
                  <span aria-hidden>{k.icon}</span> {k.name}
                </Link>
              ))}
          </div>
        </div>
      </div>
    );
  }
  const slider = (
    <div className="hero-slider" style={{ minHeight }} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {slides.map((s, j) => (
        <div key={j} className={j === i ? 'slide on' : 'slide'} inert={j !== i}>
          <BannerBox b={s} index={j} />
        </div>
      ))}
      {slides.length > 1 && (
        <div className="dots">
          {slides.map((_, j) => (
            <button key={j} aria-label={`Banner ${j + 1}`} aria-current={j === i} className={j === i ? 'on' : ''} onClick={() => setI(j)} />
          ))}
        </div>
      )}
    </div>
  );
  if (['full', 'split', 'editorial'].includes(layout)) return <div className={`hero hero-${layout} bleed`}>{slider}</div>;
  return (
    <div className={`hero hero-${layout}${side.length ? '' : ' no-side'}`}>
      {layout === 'menu' && <CategoryMenu />}
      {slider}
      {side.length > 0 && (
        <div className="hero-side">
          {side.slice(0, 2).map((b, j) => (
            <BannerBox key={j} b={b} index={j + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

function Banners({ c }: { c: Cfg }) {
  const items = (c.items as Banner[]) ?? [];
  return (
    <div className={`banner-row cols-${Math.min(4, Number(c.columns) || items.length || 1)}`}>
      {items.map((b, j) => (
        <BannerBox key={j} b={b} index={j + 1} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Khối sản phẩm
function useProducts(c: Cfg) {
  const [data, setData] = useState<ProductList | null>(null);
  const key = JSON.stringify(c);
  useEffect(() => {
    let live = true;
    api
      .get<ProductList>(
        '/api/products' +
          qs({
            category: (c.categorySlug as string) || undefined,
            categoryIndex: c.categorySlug ? undefined : (c.categoryIndex as number | undefined),
            featured: c.source === 'featured' ? 1 : undefined,
            discount: c.source === 'discount' ? 1 : undefined,
            sort: (c.sort as string) || (c.source === 'discount' ? 'discount' : undefined),
            pageSize: Number(c.limit) || 10,
          }),
      )
      .then((d) => live && setData(d))
      .catch(() => live && setData(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return data;
}

const Cards = ({ items, display, badges }: { items: ProductCardData[]; display?: string; badges?: string[] }) => (
  <div className={display === 'row' ? 'hscroll' : 'grid'} tabIndex={display === 'row' ? 0 : undefined}>
    {items.map((x) => (
      <ProductCard key={x.id} p={x} badges={badges} />
    ))}
  </div>
);

function ProductGrid({ p, c }: { p: Panel; c: Cfg }) {
  const data = useProducts(c);
  const { categories } = useSite();
  if (!data || data.items.length === 0) return null;
  const cat = data.category;
  const kids = cat && c.showChildren ? childrenOf(categories, cat.id).slice(0, 5) : [];
  // Khối trỏ theo thứ tự danh mục lấy luôn tên danh mục thật, tránh lệch với tiêu đề mẫu.
  const title = cat && c.categoryIndex != null && !c.categorySlug && !c.keepTitle ? cat.name : p.title;
  const more = cat ? `/danh-muc/${cat.slug}` : c.source === 'discount' ? '/tim-kiem?discount=1' : '/tim-kiem';
  return (
    <Section
      title={title}
      more={more}
      extra={
        kids.length > 0 && (
          <div className="chips">
            {kids.map((k) => (
              <Link key={k.id} to={`/danh-muc/${k.slug}`}>
                {k.name}
              </Link>
            ))}
          </div>
        )
      }
    >
      {c.display === 'side' ? (
        <div className="side-grid">
          <BannerBox b={{ title: cat?.name ?? p.title ?? '', subtitle: 'Khám phá ngay', emoji: cat?.icon ?? '✨', link: more, image: cat?.bannerUrl ?? undefined }} index={Number(c.categoryIndex) || 0} />
          <Cards items={data.items} badges={c.badges as string[]} />
        </div>
      ) : (
        <Cards items={data.items} display={c.display as string} badges={c.badges as string[]} />
      )}
    </Section>
  );
}

function ProductTabs({ p, c }: { p: Panel; c: Cfg }) {
  const { categories } = useSite();
  const roots = childrenOf(categories, null).slice(0, Number(c.tabs) || 5);
  const [tab, setTab] = useState('');
  const cfg = useMemo(() => ({ limit: c.limit, categorySlug: tab, source: tab ? '' : 'featured' }), [tab, c.limit]);
  const data = useProducts(cfg);
  if (!roots.length) return null;
  return (
    <Section
      title={p.title}
      extra={
        <div className="ptabs">
          {[{ slug: '', name: 'Tất cả' }, ...roots].map((r) => (
            <button key={r.slug} aria-pressed={tab === r.slug} className={tab === r.slug ? 'on' : ''} onClick={() => setTab(r.slug)}>
              {r.name}
            </button>
          ))}
        </div>
      }
    >
      {data && <Cards items={data.items} />}
    </Section>
  );
}

function FlashSale({ p, c }: { p: Panel; c: Cfg }) {
  const data = useProducts(c);
  if (!data || data.items.length === 0) return null;
  return (
    <Section className="flash" title={p.title || '⚡ Flash sale'} more="/tim-kiem?discount=1" extra={typeof c.endAt === 'string' && <Countdown endAt={c.endAt} />}>
      <Cards items={data.items} display={(c.display as string) || 'row'} />
    </Section>
  );
}

function Spotlight({ p, c }: { p: Panel; c: Cfg }) {
  const index = Number(c.index) || 0;
  const data = useProducts({ source: c.source, categorySlug: c.categorySlug, limit: index + 1 });
  const x = data?.items[index];
  if (!x) return null;
  return (
    <section className="spotlight bleed">
      <div className="container">
        <Link to={`/san-pham/${x.slug}`} className="spot-img" tabIndex={-1} aria-hidden>
          <ProductImage src={x.imageUrl} icon={x.categoryIcon} name={x.name} size="lg" />
        </Link>
        <div>
          <small>{p.title}</small>
          <h2>{x.name}</h2>
          <ul>
            {lines(x.summary).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <div className="spot-price">
            {money(x.price)} {x.oldPrice && x.oldPrice > x.price && <s>{money(x.oldPrice)}</s>}
          </div>
          <Link to={`/san-pham/${x.slug}`} className="btn primary big">
            {x.saleMode === 'cart' ? 'Xem sản phẩm' : buyLabel(x)}
          </Link>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Danh mục
function CategoryChips({ p, c }: { p: Panel; c: Cfg }) {
  const { categories, site } = useSite();
  const custom = (c.items as { label: string; link: string; icon?: string }[]) ?? [];
  const items = custom.length
    ? custom
    : categories.filter((x) => (c.source === 'all' ? x.parentId === null : x.isFeatured)).map((x) => ({ label: x.name, link: `/danh-muc/${x.slug}`, icon: x.icon ?? '' }));
  if (!items.length) return null;
  return (
    <Section title={p.title}>
      <div className={`cat-chips cat-${(c.shape as string) || (site?.theme.categoryStyle ?? 'circle')}`}>
        {items.map((x) => (
          <SmartLink key={x.link + x.label} to={x.link}>
            <span aria-hidden>{x.icon}</span>
            <b>{x.label}</b>
          </SmartLink>
        ))}
      </div>
    </Section>
  );
}

function CategoryMosaic({ p, c }: { p: Panel; c: Cfg }) {
  const { categories } = useSite();
  const items = childrenOf(categories, null).slice(0, Number(c.limit) || 5);
  if (!items.length) return null;
  return (
    <Section title={p.title}>
      <div className={`mosaic n-${items.length}`}>
        {items.map((x, i) => (
          <Link key={x.id} to={`/danh-muc/${x.slug}`} className={`mosaic-tile tone-${i % 3}`}>
            {x.bannerUrl ? <img src={x.bannerUrl} alt="" loading="lazy" /> : <span aria-hidden>{x.icon}</span>}
            <b>{x.name}</b>
          </Link>
        ))}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- Khối nội dung
function Usp({ c }: { c: Cfg }) {
  const items = (c.items as { icon: string; text: string }[]) ?? [];
  return (
    <div className="usp">
      {items.map((x) => (
        <div key={x.text}>
          <span aria-hidden>{x.icon}</span>
          {x.text}
        </div>
      ))}
    </div>
  );
}

function Vouchers({ p, c }: { p: Panel; c: Cfg }) {
  const [items, setItems] = useState<{ code: string; title: string; description?: string; endsAt?: string }[]>([]);
  useEffect(() => {
    api.get<typeof items>('/api/vouchers').then(setItems).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <Section title={p.title}>
      <div className="vouchers">
        {items.slice(0, Number(c.limit) || 4).map((v) => (
          <div key={v.code} className="voucher">
            <div>
              <b>{v.title}</b>
              <small>{v.description}</small>
              <code>{v.code}</code>
            </div>
            <button
              className="btn primary small"
              onClick={() => {
                voucherStore.set(v.code);
                toast(`Đã lưu mã ${v.code}, bấm Áp dụng trong giỏ hàng`);
              }}
            >
              Lưu mã
            </button>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Brands({ p, c }: { p: Panel; c: Cfg }) {
  const [items, setItems] = useState<{ id: number; name: string; slug: string; logoUrl?: string }[]>([]);
  useEffect(() => {
    api.get<typeof items>('/api/brands').then(setItems).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <Section title={p.title}>
      <div className="brands">
        {items.slice(0, Number(c.limit) || 12).map((b) => (
          <Link key={b.id} to={`/tim-kiem?brand=${b.slug}`}>
            {b.logoUrl ? <img src={b.logoUrl} alt={b.name} loading="lazy" /> : b.name}
          </Link>
        ))}
      </div>
    </Section>
  );
}

function Story({ p, c }: { p: Panel; c: Cfg }) {
  return (
    <section className={`story bleed${c.reverse ? ' reverse' : ''}`}>
      <div className="container">
        <div className="story-art" aria-hidden>
          {c.image ? <img src={String(c.image)} alt="" loading="lazy" /> : emojis(String(c.emoji ?? '✨')).map((e, i) => <i key={i}>{e}</i>)}
        </div>
        <div>
          <h2>{p.title}</h2>
          <p>{String(c.text ?? '')}</p>
          {c.link ? (
            <SmartLink to={String(c.link)} className="btn outline">
              {String(c.button || 'Tìm hiểu thêm')}
            </SmartLink>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Stats({ p, c }: { p: Panel; c: Cfg }) {
  const items = (c.items as { value: string; label: string }[]) ?? [];
  return (
    <Section title={p.title}>
      <div className="stats-row">
        {items.map((x) => (
          <div key={x.label}>
            <b>{x.value}</b>
            <span>{x.label}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Articles({ p, c }: { p: Panel; c: Cfg }) {
  const [items, setItems] = useState<ArticleSummary[]>([]);
  const type = (c.articleType as string) ?? 'tin-tuc';
  useEffect(() => {
    api
      .get<{ items: ArticleSummary[] }>(`/api/articles${qs({ type, pageSize: Number(c.limit) || 3 })}`)
      .then((r) => setItems(r.items))
      .catch(() => {});
  }, [type, c.limit]);
  if (!items.length) return null;
  return (
    <Section title={p.title} more={`/bai-viet/${type}`}>
      <div className="article-grid">
        {items.map((a, i) => (
          <Link key={a.id} to={`/tin/${a.slug}`} className="article-card">
            {a.thumbnail ? <img src={a.thumbnail} alt="" loading="lazy" /> : <div className={`article-ph tone-${i % 3}`} aria-hidden>📰</div>}
            <b>{a.title}</b>
            <small>{a.summary}</small>
          </Link>
        ))}
      </div>
    </Section>
  );
}

function Newsletter({ p, c }: { p: Panel; c: Cfg }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <section className="newsletter bleed">
      <div className="container">
        <h2>{p.title}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              setMsg((await api.post<{ message: string }>('/api/newsletter', { email })).message);
              setEmail('');
            } catch (er) {
              setMsg((er as Error).message);
            }
          }}
        >
          <input type="email" required aria-label="Email" placeholder={(c.placeholder as string) ?? 'Email'} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn">{String(c.button || 'Đăng ký')}</button>
        </form>
        {msg && <small role="status">{msg}</small>}
      </div>
    </section>
  );
}

function Showrooms({ p, c }: { p: Panel; c: Cfg }) {
  const items = (c.items as { name: string; address: string; phone: string; hours: string }[]) ?? [];
  return (
    <Section title={p.title}>
      <div className="showrooms">
        {items.map((s) => (
          <div key={s.name} className="showroom">
            <b>{s.name}</b>
            <span>{s.address}</span>
            <span>{s.phone}</span>
            <span>{s.hours}</span>
            <a href={`https://www.google.com/maps/search/${encodeURIComponent(s.address)}`} target="_blank" rel="noreferrer">
              Chỉ đường
            </a>
          </div>
        ))}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- Khối dựng trang
const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const colsVar = (n: unknown, d: number) => ({ '--bc': Math.min(8, Math.max(1, Number(n) || d)) }) as CSSProperties;

function Features({ p, c }: { p: Panel; c: Cfg }) {
  const items = list<{ icon?: string; image?: string; title?: string; text?: string; link?: string }>(c.items);
  return (
    <Section title={p.title}>
      <div className="bgrid features" style={colsVar(c.columns, 3)}>
        {items.map((x, i) => {
          const body = (
            <>
              {x.image ? <img src={x.image} alt="" loading="lazy" /> : x.icon && <span aria-hidden>{x.icon}</span>}
              <b>{x.title}</b>
              {x.text && <p>{x.text}</p>}
            </>
          );
          return x.link ? (
            <SmartLink key={i} to={x.link}>
              {body}
            </SmartLink>
          ) : (
            <div key={i}>{body}</div>
          );
        })}
      </div>
    </Section>
  );
}

function Gallery({ p, c }: { p: Panel; c: Cfg }) {
  const items = list<{ image?: string; caption?: string; link?: string }>(c.items).filter((x) => x.image);
  if (!items.length) return null;
  return (
    <Section title={p.title}>
      <div className={`bgrid gallery${c.fit === 'contain' ? ' contain' : ''}`} style={{ ...colsVar(c.columns, 4), '--gr': String(c.ratio || '1/1') } as CSSProperties}>
        {items.map((x, i) => {
          const body = (
            <>
              <img src={x.image} alt={x.caption ?? ''} loading="lazy" />
              {x.caption && <small>{x.caption}</small>}
            </>
          );
          return x.link ? (
            <SmartLink key={i} to={x.link}>
              {body}
            </SmartLink>
          ) : (
            <div key={i}>{body}</div>
          );
        })}
      </div>
    </Section>
  );
}

function Video({ p, c }: { p: Panel; c: Cfg }) {
  const url = String(c.url ?? '');
  const yt = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/.exec(url)?.[1];
  if (!url) return null;
  return (
    <Section title={p.title}>
      {yt ? (
        <iframe className="video" src={`https://www.youtube-nocookie.com/embed/${yt}`} title={p.title || 'Video'} allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
      ) : (
        <video className="video" src={url} poster={(c.poster as string) || undefined} controls playsInline preload="metadata" />
      )}
    </Section>
  );
}

function Faq({ p, c }: { p: Panel; c: Cfg }) {
  return (
    <Section title={p.title}>
      <div className="faq">
        {list<{ question: string; answer: string }>(c.items).map((x, i) => (
          <details key={i}>
            <summary>{x.question}</summary>
            <p>{x.answer}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

function Testimonials({ p, c }: { p: Panel; c: Cfg }) {
  return (
    <Section title={p.title}>
      <div className="bgrid quotes" style={colsVar(c.columns, 3)}>
        {list<{ text: string; name: string; role?: string; image?: string }>(c.items).map((x, i) => (
          <figure key={i}>
            <blockquote>{x.text}</blockquote>
            <figcaption>
              {x.image && <img src={x.image} alt="" loading="lazy" />}
              <span>
                <b>{x.name}</b>
                {x.role && <small>{x.role}</small>}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

function MapBlock({ p, c }: { p: Panel; c: Cfg }) {
  const { site } = useSite();
  const address = String(c.address || site?.settings.address || '');
  if (!address) return null;
  return (
    <Section title={p.title}>
      <iframe className="map" style={{ height: Number(c.height) || 360 }} title={`Bản đồ ${address}`} src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`} loading="lazy" />
    </Section>
  );
}

function HtmlBlock({ p, c }: { p: Panel; c: Cfg }) {
  // HTML do quản trị nhập. Thư mục HTML tải lên nằm trong iframe ở origin riêng (htmlframe.tsx).
  const body = <div className={`rich${c.width === 'full' ? ' bleed' : ''}`} dangerouslySetInnerHTML={{ __html: String(c.html ?? '') }} />;
  return c.width ? body : <Section title={p.title}>{body}</Section>;
}

// ---------------------------------------------------------------- Chân trang
export function FooterInfo({ c }: { c: Cfg }) {
  const { site } = useSite();
  const s = site?.settings ?? {};
  const contact = [s.hotline && `Hotline: ${s.hotline}`, s.email && `Email: ${s.email}`].filter(Boolean).join(' · ');
  const socials = [['Facebook', s.facebookUrl], ['Zalo', s.zaloUrl], ['YouTube', s.youtubeUrl]].filter(([, u]) => u);
  return (
    <div className="ft-col">
      {c.showLogo && (c.logo || site?.theme.logoUrl) ? <img className="ft-logo" src={String(c.logo || site?.theme.logoUrl)} alt={s.siteName ?? ''} /> : <h4>{s.siteName}</h4>}
      <p className="pre-line">{String(c.text || s.companyInfo || '')}</p>
      {c.showAddress !== false && s.address && <p>{s.address}</p>}
      {c.showContact !== false && contact && <p>{contact}</p>}
      {c.showHours !== false && s.workingHours && <p>Giờ làm việc: {s.workingHours}</p>}
      {c.showSocial !== false && socials.length > 0 && (
        <div className="social">
          {socials.map(([name, url]) => (
            <a key={name} href={url!} target="_blank" rel="noreferrer">
              {name}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function FooterMenu({ p, c }: { p: Panel; c: Cfg }) {
  const menus = useSite().site?.menus ?? [];
  const own = list<{ label: string; url: string }>(c.items);
  const items = own.length ? own : menus.filter((m) => m.parentId != null && m.parentId === Number(c.menuId)).sort((a, b) => a.sortOrder - b.sortOrder);
  const title = p.title || menus.find((m) => m.id === Number(c.menuId))?.label;
  return (
    <div className="ft-col">
      {title && <h4>{title}</h4>}
      {items.map((m, i) => (
        <SmartLink key={i} to={m.url || '/'} newTab={'openNewTab' in m && Boolean(m.openNewTab)}>
          {m.label}
        </SmartLink>
      ))}
    </div>
  );
}

function Copyright({ c }: { c: Cfg }) {
  const { site } = useSite();
  return <div className="ft-copy">{String(c.text ?? '').replaceAll('{nam}', String(new Date().getFullYear())).replaceAll('{ten}', site?.settings.siteName ?? '')}</div>;
}

export interface BlockStyle {
  bg?: string;
  bgImage?: string;
  color?: string;
  padY?: number;
  full?: boolean;
  hide?: '' | 'mobile' | 'desktop';
  align?: '' | 'center' | 'right';
  cols?: number;
  mobileCols?: number;
  cls?: string;
  span?: number;
}

/** Khối kèm phần "Kiểu dáng" chung (nền, màu chữ, khoảng đệm, ẩn trên điện thoại…). Không đặt gì thì không thêm thẻ bọc. */
export function PanelView({ p }: { p: Panel }) {
  const c = parseJson<Cfg>(p.configJson, {});
  const s = (c.style ?? {}) as BlockStyle;
  const footer = p.position === 'footer';
  const body = <PanelBody p={p} c={c} />;
  if (!footer && !Object.values(s).some((v) => v !== '' && v != null && v !== false)) return body;
  const painted = s.bg || s.bgImage;
  const css: Record<string, unknown> = {};
  if (painted) css['--surface'] = 'transparent';
  if (s.bg) css.background = s.bg;
  if (s.bgImage) css.background = `${s.bg ?? ''} url("${s.bgImage.replace(/["\\\n]/g, encodeURIComponent)}") center / cover`;
  if (s.color) Object.assign(css, { color: s.color, '--text': s.color, '--muted': `color-mix(in srgb, ${s.color} 75%, transparent)`, '--link': s.color });
  if (s.padY != null) css.paddingBlock = `${s.padY}px`;
  if (s.cols) css['--cols'] = s.cols;
  if (s.mobileCols) css['--mcols'] = s.mobileCols;
  if (footer) css['--span'] = Math.min(12, Math.max(1, Number(s.span) || (p.type === 'footerInfo' ? 4 : 2)));
  const cls = ['blk', painted && 'painted', s.full && 'full', s.hide && `hide-${s.hide}`, s.align && `al-${s.align}`, s.cls].filter(Boolean).join(' ');
  return (
    <div className={cls} style={css as CSSProperties}>
      {body}
    </div>
  );
}

function PanelBody({ p, c }: { p: Panel; c: Cfg }) {
  switch (p.type) {
    case 'hero':
      return <Hero c={c} />;
    case 'usp':
      return <Usp c={c} />;
    case 'banners':
      return <Banners c={c} />;
    case 'flashsale':
      return <FlashSale p={p} c={c} />;
    case 'categoryChips':
      return <CategoryChips p={p} c={c} />;
    case 'categoryMosaic':
      return <CategoryMosaic p={p} c={c} />;
    case 'productGrid':
      return <ProductGrid p={p} c={c} />;
    case 'productTabs':
      return <ProductTabs p={p} c={c} />;
    case 'spotlight':
      return <Spotlight p={p} c={c} />;
    case 'vouchers':
      return <Vouchers p={p} c={c} />;
    case 'brands':
      return <Brands p={p} c={c} />;
    case 'story':
      return <Story p={p} c={c} />;
    case 'stats':
      return <Stats p={p} c={c} />;
    case 'articles':
      return <Articles p={p} c={c} />;
    case 'newsletter':
      return <Newsletter p={p} c={c} />;
    case 'showrooms':
      return <Showrooms p={p} c={c} />;
    case 'html':
      return <HtmlBlock p={p} c={c} />;
    case 'features':
      return <Features p={p} c={c} />;
    case 'gallery':
      return <Gallery p={p} c={c} />;
    case 'video':
      return <Video p={p} c={c} />;
    case 'faq':
      return <Faq p={p} c={c} />;
    case 'testimonials':
      return <Testimonials p={p} c={c} />;
    case 'map':
      return <MapBlock p={p} c={c} />;
    case 'spacer':
      return <div className={`spacer${c.line ? ' line' : ''}`} style={{ height: Number(c.height) || 40 }} aria-hidden />;
    case 'footerInfo':
      return <FooterInfo c={c} />;
    case 'footerMenu':
      return <FooterMenu p={p} c={c} />;
    case 'copyright':
      return <Copyright c={c} />;
    default:
      return null;
  }
}

/** exact: chỉ khối khai riêng cho trang này, bỏ khối "mọi trang" (đã hiện ở vùng khác). */
export function PanelZone({ page, position, exact }: { page: string; position: string; exact?: boolean }) {
  const panels = usePanels(page).filter((p) => p.position === position && (!exact || p.pageKey === page));
  if (!panels.length) return null;
  return (
    <div className={`zone zone-${position}`}>
      <Panels items={panels} />
    </div>
  );
}

/** Trong màn thiết kế, mỗi khối được đánh dấu data-pid để bấm vào là chọn đúng khối. */
export function Panels({ items }: { items: Panel[] }) {
  const designing = useDraft() !== null;
  return (
    <>
      {items.map((p) =>
        designing ? (
          <div key={p.id} data-pid={p.id}>
            <PanelView p={p} />
          </div>
        ) : (
          <PanelView key={p.id} p={p} />
        ),
      )}
    </>
  );
}
