import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, exitPreview, previewTheme, tokens } from './api';
import { Icon, Loading, Modal } from './components';
import { isDesignMessage, setDraft, useDraft, type Draft } from './design';
import { Panels } from './panels';
import { childrenOf, themeFlags, themeOptions, themeVars, usePanels, useSetting, useSite, useThemeAssets } from './site';
import { customerStore, toast, useCart, useCustomer, useToasts, type CustomerInfo } from './store';
import type { Category, MenuItem } from './types';

export function SmartLink({ to, children, className, newTab }: { to: string; children: ReactNode; className?: string; newTab?: boolean }) {
  if (/^(https?:|tel:|mailto:|#)/.test(to) || newTab)
    return (
      <a href={to} className={className} target={newTab ? '_blank' : undefined} rel="noreferrer">
        {children}
      </a>
    );
  return (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}

const menusAt = (menus: MenuItem[], loc: string, parentId: number | null = null) =>
  menus.filter((m) => m.location === loc && m.parentId === parentId).sort((a, b) => a.sortOrder - b.sortOrder);

/** Menu danh mục dọc, rê chuột hiện mega menu cấp con. */
export function CategoryMenu({ floating }: { floating?: boolean }) {
  const { categories } = useSite();
  const [hover, setHover] = useState<Category | null>(null);
  const roots = childrenOf(categories, null);
  return (
    <div className={`cat-menu${floating ? ' floating' : ''}`} onMouseLeave={() => setHover(null)}>
      <ul>
        {roots.map((c) => (
          <li key={c.id} onMouseEnter={() => setHover(c)} className={hover?.id === c.id ? 'on' : ''}>
            <Link to={`/danh-muc/${c.slug}`}>
              <span className="ic">{c.icon}</span>
              {c.name}
              {childrenOf(categories, c.id).length > 0 && <i>›</i>}
            </Link>
          </li>
        ))}
      </ul>
      {hover && childrenOf(categories, hover.id).length > 0 && (
        <div className="mega">
          <h4>
            <Link to={`/danh-muc/${hover.slug}`}>{hover.name}</Link>
          </h4>
          <div className="mega-grid">
            {childrenOf(categories, hover.id).map((c) => (
              <div key={c.id}>
                <Link to={`/danh-muc/${c.slug}`} className="mega-title">
                  {c.icon} {c.name}
                </Link>
                {childrenOf(categories, c.id).map((cc) => (
                  <Link key={cc.id} to={`/danh-muc/${cc.slug}`}>
                    {cc.name}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type SignedIn = { token: string; customer: CustomerInfo; passwordRemoved?: boolean };
const signedIn = (r: SignedIn) => {
  tokens.setCustomer(r.token);
  customerStore.set(r.customer);
  toast(`Xin chào ${r.customer.fullName}`);
  if (r.passwordRemoved) toast('Số điện thoại đã xác minh. Mật khẩu cũ không còn dùng, từ nay đăng nhập bằng mã SMS.');
};

/** Google/Zalo trả khách về với ?social=<vé dùng một lần>: đổi vé lấy phiên rồi dọn địa chỉ. */
function finishSocialLogin() {
  const u = new URL(location.href);
  const ticket = u.searchParams.get('social');
  const error = u.searchParams.get('social_error');
  if (!ticket && !error) return;
  u.searchParams.delete('social');
  u.searchParams.delete('social_error');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  if (ticket) api.post<SignedIn>('/api/auth/oauth/finish', { ticket }).then(signedIn, (e) => toast((e as Error).message, 'err'));
  else toast(error === 'huy' ? 'Bạn đã hủy đăng nhập.' : `Chưa đăng nhập được, vui lòng thử lại. Mã sự cố: ${error!.replace(/^loi-/, '')}`, 'err');
}

// Chạy ngay khi tải trang, trước khi router đọc địa chỉ, để vé không bị giữ lại trong URL.
finishSocialLogin();

function SmsLogin({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (sent) {
        signedIn(await api.post<SignedIn>('/api/auth/sms/verify', { phone, code }));
        onDone();
      } else {
        await api.post('/api/auth/sms/send', { phone });
        setSent(true);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="form">
      <label>
        Số điện thoại
        <input required type="tel" autoComplete="tel" value={phone} disabled={sent} onChange={(e) => setPhone(e.target.value)} />
      </label>
      {sent && (
        <label>
          Mã trong tin nhắn
          <input required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.trim())} />
        </label>
      )}
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" disabled={busy}>
        {sent ? 'Đăng nhập' : 'Gửi mã'}
      </button>
      {sent && (
        <button type="button" className="link" onClick={() => (setSent(false), setCode(''), setErr(''))}>
          Đổi số hoặc gửi lại mã
        </button>
      )}
    </form>
  );
}

function AccountModal({ onClose }: { onClose: () => void }) {
  const ways = useSite().site?.login;
  const [sms, setSms] = useState(false);
  const back = encodeURIComponent(location.pathname + location.search);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ fullName: '', phone: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const r =
        mode === 'login'
          ? await api.post<SignedIn>('/api/auth/login', { username: f.phone, password: f.password })
          : await api.post<SignedIn>('/api/auth/register', f);
      signedIn(r);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal title={sms || mode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'} onClose={onClose}>
      {(ways?.google || ways?.zalo || ways?.sms) && (
        <div className="login-ways">
          {ways.google && (
            <a className="btn block" href={`/api/auth/oauth/google/start?return=${back}`}>
              <b className="g">G</b> Tiếp tục với Google
            </a>
          )}
          {ways.zalo && (
            <a className="btn block" href={`/api/auth/oauth/zalo/start?return=${back}`}>
              <b className="z">Zalo</b> Tiếp tục với Zalo
            </a>
          )}
          {ways.sms && (
            <button type="button" className="btn block" onClick={() => setSms(!sms)}>
              {sms ? 'Dùng số điện thoại và mật khẩu' : 'Nhận mã qua SMS'}
            </button>
          )}
          <div className="or">hoặc</div>
        </div>
      )}
      {sms && <SmsLogin onDone={onClose} />}
      <form onSubmit={submit} className="form" hidden={sms}>
        {mode === 'register' && (
          <label>
            Họ tên
            <input required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
          </label>
        )}
        <label>
          Số điện thoại
          <input required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </label>
        {mode === 'register' && (
          <label>
            Email
            <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </label>
        )}
        <label>
          Mật khẩu
          <input required type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </label>
        {err && <div className="err">{err}</div>}
        <button className="btn primary block">{mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}</button>
        <p className="center muted">
          {mode === 'login' ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
          <a href="#" onClick={(e) => (e.preventDefault(), setMode(mode === 'login' ? 'register' : 'login'))}>
            {mode === 'login' ? 'Đăng ký' : 'Đăng nhập'}
          </a>
        </p>
      </form>
    </Modal>
  );
}

export function SearchBox({ placeholder = 'Bạn cần tìm gì hôm nay?', autoFocus }: { placeholder?: string; autoFocus?: boolean }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        nav(`/tim-kiem?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <input aria-label="Tìm kiếm" placeholder={placeholder} autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} />
      <button aria-label="Tìm">
        <Icon name="search" size={20} />
      </button>
    </form>
  );
}

/** Menu ngang: danh mục gốc (có menu con khi rê chuột) rồi tới menu chính do quản trị khai. */
function NavLinks({ part: place = 'all', icons, max: room = 7 }: { part?: 'all' | 'categories' | 'menus'; icons?: boolean; max?: number }) {
  const { site, categories } = useSite();
  const o = themeOptions(site?.theme);
  const max = o.menuMax || room;
  const part = place === 'all' ? o.menuSource || 'all' : place;
  const roots = part === 'menus' ? [] : childrenOf(categories, null).slice(0, max);
  const menus = part === 'categories' ? [] : menusAt(site?.menus ?? [], 'main');
  return (
    <>
      {roots.map((c) => {
        const kids = childrenOf(categories, c.id);
        return (
          <div className="nav-item" key={c.id}>
            <Link to={`/danh-muc/${c.slug}`}>
              {icons && <span aria-hidden>{c.icon}</span>}
              {c.name}
              {kids.length > 0 && <Icon name="down" size={14} />}
            </Link>
            {kids.length > 0 && (
              <div className="nav-drop">
                {kids.map((k) => (
                  <Link key={k.id} to={`/danh-muc/${k.slug}`}>
                    {k.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {menus.map((m) => (
        <div className="nav-item" key={m.id}>
          <SmartLink to={m.url} newTab={m.openNewTab}>
            {m.label}
          </SmartLink>
        </div>
      ))}
    </>
  );
}

/** Menu một hàng: ẩn các mục cuối nếu không đủ chỗ (vẫn có đủ trong ngăn menu và chân trang). */
function InlineNav({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const items = [...el.querySelectorAll<HTMLElement>(':scope > .nav-item')];
      items.forEach((x) => (x.style.display = ''));
      let used = 0;
      const widths = items.map((x) => x.offsetWidth);
      items.forEach((x, i) => {
        used += widths[i];
        if (used > el.clientWidth + 1) x.style.display = 'none';
      });
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.fonts.ready.then(fit);
    document.fonts.addEventListener('loadingdone', fit);
    fit();
    return () => {
      ro.disconnect();
      document.fonts.removeEventListener('loadingdone', fit);
    };
  });
  return (
    <nav className="nav-inline" ref={ref} aria-label="Menu chính">
      {children}
    </nav>
  );
}

function Drawer({ onClose }: { onClose: () => void }) {
  const { site, categories } = useSite();
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="drawer-bg" onClick={onClose}>
      <nav className="drawer" aria-label="Menu" onClick={(e) => (e.target as HTMLElement).closest('a') && onClose()}>
        <button className="drawer-x" aria-label="Đóng menu" onClick={onClose}>
          <Icon name="close" />
        </button>
        {childrenOf(categories, null).map((c) => (
          <div key={c.id}>
            <Link to={`/danh-muc/${c.slug}`}>
              <span aria-hidden>{c.icon}</span> {c.name}
            </Link>
            {childrenOf(categories, c.id).map((k) => (
              <Link key={k.id} to={`/danh-muc/${k.slug}`} className="sub">
                {k.name}
              </Link>
            ))}
          </div>
        ))}
        <hr />
        {[...menusAt(site?.menus ?? [], 'main'), ...menusAt(site?.menus ?? [], 'topbar')].map((m) => (
          <SmartLink key={m.id} to={m.url} newTab={m.openNewTab}>
            {m.label}
          </SmartLink>
        ))}
      </nav>
    </div>
  );
}

function Header() {
  const { site } = useSite();
  const cartLines = useCart();
  const customer = useCustomer();
  const loc = useLocation();
  const [account, setAccount] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    setCatOpen(false);
    setSearchOpen(false);
  }, [loc]);
  if (!site) return null;
  const { settings, theme, menus } = site;
  const layout = theme.headerLayout;
  const o = themeOptions(theme);
  const count = cartLines.reduce((s, l) => s + l.quantity, 0);
  const hotline = settings.hotline ?? '';

  const logo = (
    <Link to="/" className="logo">
      {theme.logoUrl ? <img src={theme.logoUrl} alt={settings.siteName ?? ''} /> : settings.siteName}
    </Link>
  );
  const burger = (
    <button className="ha burger" aria-label="Mở menu" onClick={() => setDrawer(true)}>
      <Icon name="menu" />
    </button>
  );
  const catButton = (
    <div className="cat-toggle" onMouseLeave={() => setCatOpen(false)}>
      <button aria-expanded={catOpen} onClick={() => setCatOpen(!catOpen)}>
        <Icon name="menu" size={18} /> Danh mục
      </button>
      {catOpen && <CategoryMenu floating />}
    </div>
  );
  const actions = (withSearch: boolean) => (
    <div className="header-actions">
      {withSearch && (
        <button className="ha" aria-label="Tìm kiếm" aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}>
          <Icon name="search" />
        </button>
      )}
      {o.ctaLabel && (
        <SmartLink to={o.ctaLink || '/lien-he'} className="btn primary hd-cta">
          {o.ctaLabel}
        </SmartLink>
      )}
      {!withSearch && hotline && !o.hideHotline && (
        <a href={`tel:${hotline.replace(/\s/g, '')}`} className="ha hotline">
          <Icon name="phone" />
          <small>
            Hotline
            <b>{hotline}</b>
          </small>
        </a>
      )}
      {customer ? (
        <Link to="/tai-khoan" className="ha" aria-label="Tài khoản">
          <Icon name="user" />
          {!withSearch && <small>{customer.fullName.split(' ').slice(-1)[0]}</small>}
        </Link>
      ) : (
        <button className="ha" aria-label="Đăng nhập" onClick={() => setAccount(true)}>
          <Icon name="user" />
          {!withSearch && <small>Đăng nhập</small>}
        </button>
      )}
      <Link to="/gio-hang" className="ha cart-ha" aria-label={`Giỏ hàng, ${count} sản phẩm`}>
        <Icon name="cart" />
        {count > 0 && <em>{count}</em>}
        {!withSearch && <small>Giỏ hàng</small>}
      </Link>
    </div>
  );
  const row = (children: ReactNode, cls = '') => <div className={`container header-in ${cls}`}>{children}</div>;

  return (
    <header className={`site-header hd-${layout}${layout === 'overlay' && loc.pathname === '/' && ['full', 'editorial', 'search'].includes(theme.heroLayout) ? ' over' : ''}`}>
      {!o.hideTopbar && (
      <div className="topbar">
        <div className="container topbar-in">
          <span>{o.topbarText || settings.slogan}</span>
          <div>
            {menusAt(menus, 'topbar').map((m) => (
              <SmartLink key={m.id} to={m.url} newTab={m.openNewTab}>
                {m.label}
              </SmartLink>
            ))}
          </div>
        </div>
      </div>
      )}
      <div className="header-main">
        {layout === 'market' && row(<>{burger}{logo}{catButton}<SearchBox placeholder={o.searchPlaceholder || undefined} />{actions(false)}</>)}
        {layout === 'classic' && row(<>{burger}{logo}<SearchBox placeholder={o.searchPlaceholder || undefined} />{actions(false)}</>)}
        {(layout === 'inline' || layout === 'overlay') && row(<>{burger}{logo}<InlineNav><NavLinks max={6} /></InlineNav>{actions(true)}</>)}
        {layout === 'center' && row(<>{burger}<SearchBox placeholder={o.searchPlaceholder || undefined} />{logo}{actions(false)}</>, 'three')}
        {layout === 'split' && row(<>{burger}<InlineNav><NavLinks part="categories" max={5} /></InlineNav>{logo}<div className="split-right"><InlineNav><NavLinks part="menus" /></InlineNav>{actions(true)}</div></>, 'three')}
      </div>
      {['market', 'classic', 'center'].includes(layout) && (
        <nav className="mainnav" aria-label="Danh mục">
          <div className="container mainnav-in">
            {layout === 'classic' && theme.heroLayout === 'menu' && catButton}
            <NavLinks icons={layout === 'market'} />
          </div>
        </nav>
      )}
      <div className={`container mobile-search${searchOpen ? ' open' : ''}`}>
        <SearchBox key={String(searchOpen)} autoFocus={searchOpen} placeholder={o.searchPlaceholder || undefined} />
      </div>
      {account && <AccountModal onClose={() => setAccount(false)} />}
      {drawer && <Drawer onClose={() => setDrawer(false)} />}
    </header>
  );
}

/** Chân trang: có khối ở vùng footer / footerBottom thì vẽ theo khối, chưa có thì dùng mẫu mặc định bên dưới. */
function Footer() {
  const { site } = useSite();
  const panels = usePanels('all');
  const cols = panels.filter((p) => p.position === 'footer');
  const bottom = panels.filter((p) => p.position === 'footerBottom');
  const line = bottom.length ? (
    <div className="container ft-bottom">
      <Panels items={bottom} />
    </div>
  ) : (
    <div className="copyright">© {new Date().getFullYear()} {site?.settings.siteName}</div>
  );
  if (cols.length)
    return (
      <footer className="site-footer">
        <div className="container ft-grid">
          <Panels items={cols} />
        </div>
        {line}
      </footer>
    );
  const menus = site?.menus ?? [];
  const s = site?.settings ?? {};
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <h4>{s.siteName}</h4>
          <p>{s.companyInfo}</p>
          <p>{s.address}</p>
          <p>Hotline: {s.hotline} · Email: {s.email}</p>
          <p>Giờ làm việc: {s.workingHours}</p>
          <div className="social">
            {s.facebookUrl && <a href={s.facebookUrl} target="_blank" rel="noreferrer">Facebook</a>}
            {s.zaloUrl && <a href={s.zaloUrl} target="_blank" rel="noreferrer">Zalo</a>}
            {s.youtubeUrl && <a href={s.youtubeUrl} target="_blank" rel="noreferrer">YouTube</a>}
          </div>
        </div>
        {menusAt(menus, 'footer').map((col) => (
          <div key={col.id}>
            <h4>{col.label}</h4>
            {menusAt(menus, 'footer', col.id).map((m) => (
              <SmartLink key={m.id} to={m.url} newTab={m.openNewTab}>
                {m.label}
              </SmartLink>
            ))}
          </div>
        ))}
      </div>
      {line}
    </footer>
  );
}

function FloatingContact() {
  const hotline = useSetting('hotline');
  const zalo = useSetting('zaloUrl');
  const fb = useSetting('facebookUrl');
  return (
    <div className="float-contact">
      {fb && <a href={fb} target="_blank" rel="noreferrer" title="Chat Facebook">💬</a>}
      {zalo && <a href={zalo} target="_blank" rel="noreferrer" title="Chat Zalo">Z</a>}
      {hotline && (
        <a href={`tel:${hotline.replace(/\s/g, '')}`} title="Gọi hotline" aria-label="Gọi hotline">
          <Icon name="phone" />
        </a>
      )}
    </div>
  );
}

export function Toasts() {
  const list = useToasts();
  return (
    <div className="toasts">
      {list.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Đầu nhận của màn thiết kế: áp bản nháp, đổi trang, báo khối được bấm. Chỉ nghe cửa sổ cha cùng website. */
function DesignBridge() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const on = useDraft() !== null;
  useEffect(() => {
    if (window.parent === window || !previewTheme) return;
    const send = (m: object) => window.parent.postMessage(m, location.origin);
    const onMessage = async (e: MessageEvent) => {
      if (!isDesignMessage(e, window.parent)) return;
      const d = e.data as { wb2c: string; draft?: Draft; to?: string; id?: number };
      if (d.wb2c === 'draft' && d.draft) setDraft(d.draft);
      else if (d.wb2c === 'go' && d.to) {
        let to = d.to;
        if (to === '@product') to = await api.get<{ items: { slug: string }[] }>('/api/products?pageSize=1').then((r) => (r.items[0] ? `/san-pham/${r.items[0].slug}` : '/tim-kiem'), () => '/tim-kiem');
        else if (to === '@article') to = await api.get<{ items: { slug: string }[] }>('/api/articles?type=tin-tuc&pageSize=1').then((r) => (r.items[0] ? `/tin/${r.items[0].slug}` : '/bai-viet/tin-tuc'), () => '/bai-viet/tin-tuc');
        nav(to);
      } else if (d.wb2c === 'focus') {
        document.querySelectorAll('.pid-on').forEach((x) => x.classList.remove('pid-on'));
        const el = document.querySelector(`[data-pid="${Number(d.id)}"] > *`);
        el?.classList.add('pid-on');
        // Không dùng scrollIntoView: nó cuộn luôn cả trang thiết kế bên ngoài.
        if (el) {
          const r = el.getBoundingClientRect();
          window.scrollTo({ top: scrollY + r.top - Math.max(80, (innerHeight - r.height) / 2), behavior: 'smooth' });
        }
      }
    };
    window.addEventListener('message', onMessage);
    send({ wb2c: 'design-hello' });
    return () => window.removeEventListener('message', onMessage);
  }, [nav]);
  useEffect(() => {
    if (!on) return;
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      const link = el.closest('a');
      if (link || el.closest('[type=submit], form button')) {
        e.preventDefault();
        e.stopPropagation();
      }
      const pid = el.closest('[data-pid]')?.getAttribute('data-pid');
      const area = pid ? null : el.closest('.site-header') ? 'header' : el.closest('.site-footer') ? 'footer' : null;
      if (pid || area) window.parent.postMessage({ wb2c: 'design-pick', id: pid ? Number(pid) : null, area }, location.origin);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [on]);
  useEffect(() => {
    if (on) window.parent.postMessage({ wb2c: 'design-at', path: pathname }, location.origin);
  }, [on, pathname]);
  return null;
}

export function ShopLayout() {
  const designing = useDraft() !== null;
  const { site, error, reload } = useSite();
  useThemeAssets(site?.theme);
  if (!site)
    return error ? (
      <div className="loading">
        Không tải được website: {error}{' '}
        <button className="link" onClick={reload}>
          Thử lại
        </button>
      </div>
    ) : (
      <Loading />
    );
  const t = site.theme;
  return (
    <div className={`shop${designing ? ' designing' : ''}`} style={themeVars(t)} data-opts={themeFlags(t)} data-head={t.headingStyle} data-cat={t.categoryStyle} data-card={t.cardStyle} data-hero={t.heroLayout}>
      <Header />
      <main className="container main">
        <Outlet />
      </main>
      <Footer />
      {themeOptions(t).floatSide !== 'hide' && <FloatingContact />}
      <DesignBridge />
      {previewTheme && !designing && (
        <div className="preview-bar">
          {site.preview ? (
            <>
              Đang xem thử: <b>{t.name}</b>
            </>
          ) : (
            'Không xem thử được: hãy đăng nhập quản trị trước.'
          )}
          {window.self === window.top && <button onClick={exitPreview}>Thoát xem thử</button>}
        </div>
      )}
      <Toasts />
    </div>
  );
}
