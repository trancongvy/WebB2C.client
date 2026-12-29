import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export const BUNDLE_PATH = '/uploads/html/';
const MAX_HEIGHT = 30000;

/** Thẻ nhúng một thư mục HTML vào nội dung (bài viết, khối, mô tả). Tên thư mục giữ ở title. */
export const bundleTag = (url: string, title: string) =>
  `<iframe src="${url}" title="${title.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" loading="lazy" style="width:100%;height:480px;border:0"></iframe>`;

/**
 * Phía trang ngoài của các thư mục HTML đã nhúng (mã trong khung: Services/HtmlBundles.cs): chỉnh khung cao đúng bằng
 * nội dung, mở liên kết và cuộn tới mục giúp khung. Gắn một lần cho cả ứng dụng, nên iframe nằm trong bất kỳ đoạn HTML nào cũng chạy.
 */
export function HtmlFrames() {
  const nav = useNavigate();
  useEffect(() => {
    const frames = () => [...document.querySelectorAll('iframe')].filter((f) => f.getAttribute('src')?.startsWith(BUNDLE_PATH));
    const tellView = (f: HTMLIFrameElement) => f.contentWindow?.postMessage({ wb2c: 'view', height: window.innerHeight }, '*');
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { wb2c?: string; height?: number; top?: number; url?: string } | null;
      if (!d || typeof d !== 'object' || !d.wb2c) return;
      const f = frames().find((x) => x.contentWindow === e.source);
      if (!f) return;
      if (d.wb2c === 'ready') tellView(f);
      else if (d.wb2c === 'height' && Number.isFinite(d.height)) f.style.height = `${Math.min(MAX_HEIGHT, Math.max(40, Math.ceil(d.height!)))}px`;
      else if (d.wb2c === 'scroll' && Number.isFinite(d.top)) window.scrollTo({ top: window.scrollY + f.getBoundingClientRect().top + d.top! - 80, behavior: 'smooth' });
      else if (d.wb2c === 'open' && typeof d.url === 'string' && navigator.userActivation?.isActive !== false) {
        // Chỉ mở khi khách vừa bấm, và chỉ nhận các loại liên kết thông thường.
        let u: URL;
        try {
          u = new URL(d.url);
        } catch {
          return;
        }
        if (u.origin === location.origin) nav(u.pathname + u.search + u.hash);
        else if (/^https?:$/.test(u.protocol)) window.open(u.href, '_blank', 'noopener');
        else if (/^(tel|mailto):$/.test(u.protocol)) location.href = u.href;
      }
    };
    const onResize = () => frames().forEach(tellView);
    window.addEventListener('message', onMessage);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('resize', onResize);
    };
  }, [nav]);
  return null;
}
