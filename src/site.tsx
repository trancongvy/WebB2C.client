import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { api } from './api';
import { panelsFor, useDraft } from './design';
import type { Category, Panel, SiteData, Theme, ThemeOptions } from './types';
import { parseJson } from './utils';

interface SiteCtx {
  site: SiteData | null;
  categories: Category[];
  error: string;
  reload: () => void;
}
const Ctx = createContext<SiteCtx>({ site: null, categories: [], error: '', reload: () => {} });

// ---------------------------------------------------------------- Màu sắc suy ra từ theme
const rgb = (hex: string) => {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0);
};
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Chữ đen hay trắng dễ đọc hơn trên nền này; nghiêng về trắng vì nút màu thương hiệu thường dùng chữ trắng. */
const onColor = (hex: string) => (luminance(hex) > 0.36 ? '#111111' : '#ffffff');

const FONT_FALLBACK = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = ['Lora', 'Source Serif 4', 'Playfair Display', 'Cormorant Garamond'];
const fontStack = (f: string) => `"${f}", ${SERIF.includes(f) ? 'Georgia, serif' : FONT_FALLBACK}`;

export const themeOptions = (t: Theme | undefined) => parseJson<ThemeOptions>(t?.optionsJson, {});

export function themeVars(t: Theme): CSSProperties {
  const o = themeOptions(t);
  // Chỉ khai biến khi có đặt, để CSS dùng giá trị mặc định của giao diện.
  const extra = Object.fromEntries(
    Object.entries({
      '--logo-h': o.logoHeight && `${o.logoHeight}px`,
      '--fs': o.fontSize && `${o.fontSize}px`,
      '--hs': o.headingScale && o.headingScale / 100,
      '--hw': o.headingWeight,
      '--sec-gap': o.sectionGap != null && `${o.sectionGap}px`,
      '--card-gap': o.cardGap != null && `${o.cardGap}px`,
      '--mcols': o.mobileCols,
      '--fit': o.imageFit,
      '--name-lines': o.nameLines,
      '--link': o.linkColor,
      '--sale': o.saleColor,
      '--surface': o.surfaceColor,
      '--card': o.cardColor,
      '--border': o.borderColor,
    }).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && v !== 0),
  );
  const dark = luminance(t.bodyBg) < 0.2;
  const flat = t.cardStyle === 'minimal' || t.bodyBg.toLowerCase() === '#fff' || t.bodyBg.toLowerCase() === '#ffffff';
  const btn = t.buttonStyle === 'pill' ? '999px' : t.buttonStyle === 'square' ? '0px' : '8px';
  return {
    '--primary': t.primaryColor,
    '--on-primary': onColor(t.primaryColor),
    '--secondary': t.secondaryColor,
    '--on-secondary': onColor(t.secondaryColor),
    '--header-bg': t.headerBg,
    '--header-text': t.headerText,
    '--topbar-bg': t.topbarBg,
    '--topbar-text': t.topbarText,
    '--nav-bg': t.navBg,
    '--nav-text': t.navText,
    '--body-bg': t.bodyBg,
    '--text': t.textColor,
    '--price': t.priceColor,
    '--footer-bg': t.footerBg,
    '--footer-text': t.footerText,
    '--surface': dark ? '#1a1a1a' : flat ? t.bodyBg : '#ffffff',
    '--card': dark ? '#1a1a1a' : '#ffffff',
    '--border': `color-mix(in srgb, ${t.textColor} 14%, ${t.bodyBg})`,
    '--muted': `color-mix(in srgb, ${t.textColor} 66%, ${t.bodyBg})`,
    '--tint': `color-mix(in srgb, ${t.primaryColor} 9%, ${dark ? '#262626' : '#ffffff'})`,
    '--font': fontStack(t.fontFamily),
    '--heading-font': fontStack(t.headingFont),
    '--radius': `${t.borderRadius}px`,
    '--btn-radius': btn,
    '--cols': t.columns,
    '--ratio': t.imageRatio,
    '--container': `${t.containerWidth}px`,
    colorScheme: dark ? 'dark' : 'light',
    ...extra,
  } as CSSProperties;
}

/** Các tùy chọn dạng bật/tắt, thành từ khóa trong data-opts để CSS bắt. */
export function themeFlags(t: Theme) {
  const o = themeOptions(t);
  return [o.sticky && 'sticky', o.hideFacts && 'no-facts', o.hideStock && 'no-stock', o.hideOff && 'no-off', o.cardAlign === 'center' && 'card-center', o.filterSide && `filter-${o.filterSide}`, o.productSide && `product-${o.productSide}`, o.articleSide && `article-${o.articleSide}`, o.floatSide === 'left' && 'float-left'].filter(Boolean).join(' ');
}

/** Tải font và CSS riêng của theme khi vào trang khách, gỡ khi rời (trang quản trị không bị ảnh hưởng). */
export function useThemeAssets(t: Theme | undefined) {
  const fonts = t && [...new Set([t.fontFamily, t.headingFont])].join('|');
  const css = t?.customCss ?? '';
  useEffect(() => {
    if (!fonts) return;
    const names = fonts.split('|');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${names.map((n) => `family=${encodeURIComponent(n).replace(/%20/g, '+')}:wght@400;600;700`).join('&')}&display=swap`;
    document.head.append(link);
    return () => link.remove();
  }, [fonts]);
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    return () => style.remove();
  }, [css]);
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [site, setSite] = useState<SiteData | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState('');
  const [n, setN] = useState(0);
  const draft = useDraft();
  const shown = useMemo(() => (site && draft ? { ...site, theme: draft.theme } : site), [site, draft]);
  useEffect(() => {
    panelCache.clear();
    setError('');
    api
      .get<SiteData>('/api/site')
      .then((s) => {
        setSite(s);
        document.title = [s.settings.siteName, s.settings.slogan].filter(Boolean).join(' - ');
      })
      .catch((e) => setError((e as Error).message));
    api.get<Category[]>('/api/categories').then(setCategories).catch(() => {});
  }, [n]);
  return <Ctx.Provider value={{ site: shown, categories, error, reload: () => setN((x) => x + 1) }}>{children}</Ctx.Provider>;
}

export const useSite = () => useContext(Ctx);
export const useSetting = (key: string) => useContext(Ctx).site?.settings[key] ?? '';

// Nhiều PanelZone trên cùng trang dùng chung một lần gọi API.
const panelCache = new Map<string, Promise<Panel[]>>();
export function usePanels(page: string) {
  const [panels, setPanels] = useState<Panel[]>([]);
  const code = useContext(Ctx).site?.theme.code;
  const draft = useDraft();
  useEffect(() => {
    let live = true;
    if (!code) return;
    const key = `${code}|${page}`;
    let p = panelCache.get(key);
    if (!p) {
      p = api.get<Panel[]>(`/api/panels?page=${page}`);
      panelCache.set(key, p);
      p.catch(() => panelCache.delete(key));
    }
    p.then((x) => live && setPanels(x)).catch(() => {});
    return () => {
      live = false;
    };
  }, [page, code]);
  return draft ? panelsFor(draft.panels, page, draft.theme.code).filter((p) => p.isActive) : panels;
}

export function childrenOf(categories: Category[], parentId: number | null) {
  return categories.filter((c) => c.parentId === parentId).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}
