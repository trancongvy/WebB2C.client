import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSite } from './site';
import { cart } from './store';
import type { ProductCardData } from './types';
import { discountPercent, lines, money } from './utils';

export function ProductImage({ src, icon, name, size = 'md' }: { src?: string | null; icon?: string | null; name: string; size?: 'sm' | 'md' | 'lg' }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) return <img className={`pimg pimg-${size}`} src={src} alt={name} loading="lazy" onError={() => setBroken(true)} />;
  return (
    <div className={`pimg pimg-${size} pimg-ph`} aria-label={name}>
      <span>{icon || '🛍️'}</span>
    </div>
  );
}

export const buyLabel = (p: Pick<ProductCardData, 'saleMode' | 'options'>) =>
  p.saleMode === 'booking' ? 'Đặt ngay' : p.saleMode === 'lead' ? 'Đăng ký tư vấn' : p.saleMode === 'digital' ? 'Đăng ký học' : p.options.length ? 'Chọn mua' : 'Thêm vào giỏ';

/** Thẻ sản phẩm theo 5 kiểu của theme: bordered, shadow, minimal, button (nút mua rộng), travel (tour, phòng). */
export function ProductCard({ p, badges }: { p: ProductCardData; badges?: string[] }) {
  const style = useSite().site?.theme.cardStyle ?? 'bordered';
  const off = discountPercent(p.price, p.oldPrice);
  const to = `/san-pham/${p.slug}`;
  const direct = p.saleMode === 'cart' && !p.options.length;
  const colors = p.options.flatMap((g) => g.values).filter((v) => v.color);
  const facts = style === 'travel' ? p.attributes.slice(0, 2).map((a) => a.value) : lines(p.summary).slice(0, 2);
  const buy = (className: string, content: ReactNode) =>
    direct ? (
      <button className={className} aria-label={`Thêm ${p.name} vào giỏ`} onClick={() => cart.add(p)}>
        {content}
      </button>
    ) : (
      <Link className={className} to={to} aria-label={`${buyLabel(p)}: ${p.name}`}>
        {content}
      </Link>
    );
  return (
    <article className={`product-card pc-${style}`}>
      <Link to={to} className="pc-img" tabIndex={-1} aria-hidden>
        <ProductImage src={p.imageUrl} icon={p.categoryIcon} name={p.name} />
        {off > 0 && <span className="pc-off">-{off}%</span>}
      </Link>
      {badges && badges.length > 0 && (
        <div className="pc-badges">
          {badges.map((b) => (
            <span key={b}>{b}</span>
          ))}
        </div>
      )}
      <Link to={to} className="pc-name" title={p.name}>
        {p.name}
      </Link>
      {style !== 'minimal' && facts.length > 0 && <div className="pc-facts">{facts.join(' · ')}</div>}
      <div className="pc-price">
        <b>
          {p.saleMode === 'lead' || p.options.some((g) => g.values.some((v) => v.add > 0)) ? <small>Từ </small> : null}
          {money(p.price)}
        </b>
        {p.oldPrice && p.oldPrice > p.price && <s>{money(p.oldPrice)}</s>}
      </div>
      {colors.length > 0 && (
        <div className="pc-colors">
          {colors.slice(0, 5).map((c) => (
            <i key={c.label} style={{ background: c.color! }} title={c.label} />
          ))}
        </div>
      )}
      {style === 'button' || style === 'travel' ? (
        buy('btn pc-buy', buyLabel(p))
      ) : style === 'minimal' ? null : (
        <div className="pc-foot">
          <span className={p.stock > 0 || p.saleMode !== 'cart' ? 'in-stock' : 'out-stock'}>{p.saleMode === 'digital' ? 'Học trực tuyến' : p.saleMode !== 'cart' ? buyLabel(p) : p.stock > 0 ? 'Còn hàng' : 'Liên hệ'}</span>
          {buy('btn-cart', <Icon name={direct ? 'cart' : 'arrow'} />)}
        </div>
      )}
    </article>
  );
}

const ICONS: Record<string, ReactNode> = {
  cart: <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6.2M10 20.2h.01M17 20.2h.01" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.700 1.900 7.500 5.500" />,
  search: <path d="M10.500 17.500a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM15.700 15.700 21 21" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  phone: <path d="M6 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 6 6l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4 5.700a2 2 0 0 1 2-2.200Z" />,
  close: <path d="M5 5l14 14M19 5 5 19" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  down: <path d="m7 10 5 5 5-5" />,
};
export function Icon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONS[name]}
    </svg>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`}>
        <div className="modal-head">
          <b>{title}</b>
          <button className="x" aria-label="Đóng" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Countdown({ endAt }: { endAt: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = new Date(endAt).getTime() - now;
  if (!(diff > 0)) return null;
  const parts = [Math.floor(diff / 86400000), Math.floor(diff / 3600000) % 24, Math.floor(diff / 60000) % 60, Math.floor(diff / 1000) % 60];
  return (
    <div className="countdown">
      {parts.map((v, i) => (
        <span key={i}>
          <b>{String(v).padStart(2, '0')}</b>
          <small>{['Ngày', 'Giờ', 'Phút', 'Giây'][i]}</small>
        </span>
      ))}
    </div>
  );
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="breadcrumb">
      <Link to="/">Trang chủ</Link>
      {items.map((it, i) => (
        <span key={i}>
          {' › '}
          {it.to ? <Link to={it.to}>{it.label}</Link> : <b>{it.label}</b>}
        </span>
      ))}
    </nav>
  );
}

export const Loading = () => <div className="loading">Đang tải…</div>;

export type Banner = { overlay?: boolean; textColor?: string; image?: string; title?: string; subtitle?: string; link?: string; bg?: string; emoji?: string; button?: string };

/** Có ảnh thì hiện ảnh; chưa có thì vẽ nền theo màu theme kèm chữ và hình minh họa. index đổi tông giữa các banner cạnh nhau. */
export function BannerBox({ b, className = '', index = 0 }: { b: Banner; className?: string; index?: number }) {
  const inner = b.image && !b.overlay ? (
    <img src={b.image} alt={b.title ?? ''} />
  ) : (
    <div className={`banner-art tone-${index % 3}`} style={{ ...(b.image ? { background: `linear-gradient(90deg, rgb(0 0 0 / .45), rgb(0 0 0 / .08)), url("${b.image.replace(/["\\\n]/g, encodeURIComponent)}") center / cover`, color: '#fff' } : b.bg ? { background: b.bg } : {}), ...(b.textColor ? { color: b.textColor } : {}) }}>
      <div className="banner-text">
        <b>{b.title}</b>
        {b.subtitle && <span>{b.subtitle}</span>}
        {b.button && <em>{b.button}</em>}
      </div>
      {b.emoji && !b.image && (
        <div className="banner-emoji" aria-hidden>
          {emojis(b.emoji).map((e, i) => (
            <i key={i}>{e}</i>
          ))}
        </div>
      )}
    </div>
  );
  return b.link && /^(https?:|tel:|mailto:)/.test(b.link) ? (
    <a href={b.link} className={`banner ${className}`}>
      {inner}
    </a>
  ) : b.link ? (
    <Link to={b.link} className={`banner ${className}`}>
      {inner}
    </Link>
  ) : (
    <div className={`banner ${className}`}>{inner}</div>
  );
}

/** Tách chuỗi emoji thành từng hình (emoji ghép như gia đình là một hình). */
export const emojis = (s: string) => [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment).filter((x) => x.trim());
