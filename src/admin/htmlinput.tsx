import { useRef, useState } from 'react';
import { api, tokens } from '../api';
import { BUNDLE_PATH, bundleTag } from '../htmlframe';
import { toast } from '../store';

const TYPES = /\.(html?|css|m?js|json|txt|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp3|wav|ogg|mp4|webm|glb|gltf|bin)$/i;
const MB = 1024 * 1024;

/** Lọc thư mục vừa chọn: bỏ tên thư mục gốc, bỏ file ẩn hoặc không hỗ trợ, kiểm index.html và dung lượng. */
function prepare(list: File[]) {
  const all = list.map((file) => {
    const rel = file.webkitRelativePath || file.name;
    return { file, path: rel.includes('/') ? rel.slice(rel.indexOf('/') + 1) : rel };
  });
  const files = all.filter((x) => TYPES.test(x.path) && !x.path.split('/').some((s) => s.startsWith('.')));
  if (!files.some((x) => x.path === 'index.html')) {
    // Chỉ có đúng một trang ở cấp đầu thì lấy nó làm trang chính.
    const pages = files.filter((x) => /^[^/]+\.html?$/i.test(x.path));
    if (pages.length !== 1) throw new Error('Thư mục phải có file index.html ở ngay cấp đầu.');
    pages[0].path = 'index.html';
  }
  if (files.length > 300) throw new Error(`Thư mục có ${files.length} file, tối đa 300.`);
  const big = files.find((x) => x.file.size > 20 * MB);
  if (big) throw new Error(`${big.path} vượt quá 20 MB.`);
  if (files.reduce((s, x) => s + x.file.size, 0) > 50 * MB) throw new Error('Cả thư mục vượt quá 50 MB.');
  const first = list[0].webkitRelativePath;
  return { files, skipped: all.length - files.length, name: first ? first.split('/')[0] : list[0].name };
}

async function uploadFolder(list: File[], onProgress: (s: string) => void) {
  const { files, skipped, name } = prepare(list);
  const { id } = await api.post<{ id: string }>('/api/admin/html');
  let next = 0;
  let done = 0;
  onProgress(`0/${files.length}`);
  try {
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (next < files.length) {
          const x = files[next++];
          const res = await fetch(`/api/admin/html/${id}/file?path=${encodeURIComponent(x.path)}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${tokens.admin()}`, 'Content-Type': 'application/octet-stream' },
            body: x.file,
          });
          if (!res.ok) {
            const m = (await res.json().catch(() => null)) as { message?: string } | null;
            throw new Error(m?.message ?? `Không tải được ${x.path} (lỗi ${res.status}).`);
          }
          onProgress(`${++done}/${files.length}`);
        }
      }),
    );
    const { url } = await api.post<{ url: string }>(`/api/admin/html/${id}/done`);
    if (skipped) toast(`Đã bỏ qua ${skipped} file không hỗ trợ`);
    return { url, name };
  } catch (e) {
    next = files.length;
    api.del(`/api/admin/html/${id}`).catch(() => {});
    throw e;
  }
}

const FRAME = /<iframe\b[^>]*\ssrc="\/uploads\/html\/([\w-]+)\/index\.html"[^>]*>\s*<\/iframe>/gi;
const unescapeAttr = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const bundlesIn = (html: string) => [...html.matchAll(FRAME)].map((m) => ({ tag: m[0], id: m[1], name: unescapeAttr(/\stitle="([^"]*)"/i.exec(m[0])?.[1] ?? '') || 'Thư mục HTML' }));

const SNIPPETS: [string, string, string, string?][] = [
  ['Tiêu đề', '<h2>', '</h2>', 'Tiêu đề'],
  ['Đoạn', '<p>', '</p>', 'Nội dung'],
  ['Đậm', '<b>', '</b>', 'chữ đậm'],
  ['Nghiêng', '<i>', '</i>', 'chữ nghiêng'],
  ['Danh sách', '<ul>\n  <li>', '</li>\n</ul>', 'Mục'],
  ['Liên kết', '<a href="/">', '</a>', 'Xem thêm'],
];

/** Ô nội dung HTML dùng chung: gõ mã, chèn nhanh, tải cả thư mục trang HTML, sửa index.html của thư mục, xem thử. */
export function HtmlInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(value);
  latest.current = value;
  const [view, setView] = useState<'code' | 'preview'>(() => (bundlesIn(value).length ? 'preview' : 'code'));
  const [busy, setBusy] = useState('');
  const [edit, setEdit] = useState<{ id: string; html: string; original: string } | null>(null);
  const bundles = bundlesIn(value);

  const insert = (before: string, after = '', sample = '') => {
    const el = area.current;
    const text = latest.current;
    const [s, e] = el ? [el.selectionStart, el.selectionEnd] : [text.length, text.length];
    onChange(text.slice(0, s) + before + (text.slice(s, e) || sample) + after + text.slice(e));
  };
  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy('');
    }
  };
  const chooseFolder = (input: HTMLInputElement, replace?: string) => {
    const list = [...(input.files ?? [])];
    input.value = '';
    if (list.length)
      run(async () => {
        const r = await uploadFolder(list, (p) => setBusy(`Đang tải ${p} file…`));
        const tag = bundleTag(r.url, r.name);
        if (replace) onChange(latest.current.replace(replace, () => tag));
        else insert((latest.current && !latest.current.endsWith('\n') ? '\n' : '') + tag);
        setView('preview');
        toast('Đã tải thư mục HTML, bấm Lưu để áp dụng');
      });
  };
  const folderInput = (label: string, cls: string, replace?: string) => (
    <label className={cls}>
      {label}
      <input type="file" multiple hidden disabled={!!busy} {...({ webkitdirectory: '' } as object)} onChange={(e) => chooseFolder(e.target, replace)} />
    </label>
  );
  const openSource = (id: string) => run(async () => { const { html } = await api.get<{ html: string }>(`/api/admin/html/${id}/source`); setEdit({ id, html, original: html }); });
  const saveSource = () =>
    run(async () => {
      if (!edit) return;
      if (edit.html !== edit.original) {
        setBusy('Đang lưu…');
        const { id } = await api.post<{ id: string }>(`/api/admin/html/${edit.id}/copy`, { html: edit.html });
        onChange(latest.current.replaceAll(BUNDLE_PATH + edit.id + '/', () => `${BUNDLE_PATH}${id}/`));
        toast('Đã sửa index.html, bấm Lưu để áp dụng');
      }
      setEdit(null);
    });

  if (edit)
    return (
      <div className="html-input">
        <div className="hi-bar">
          <b>index.html</b>
          <span className="hi-end">
            {busy}
            <button type="button" className="btn small" onClick={() => setEdit(null)}>
              Bỏ thay đổi
            </button>
            <button type="button" className="btn small primary" disabled={!!busy} onClick={saveSource}>
              Xong
            </button>
          </span>
        </div>
        <textarea className="mono" rows={22} spellCheck={false} aria-label="Mã index.html" value={edit.html} onChange={(e) => setEdit({ ...edit, html: e.target.value })} />
      </div>
    );
  return (
    <div className="html-input">
      <div className="hi-bar">
        <span className="hi-tabs">
          {(['code', 'preview'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
              {v === 'code' ? 'Mã HTML' : 'Xem thử'}
            </button>
          ))}
        </span>
        {view === 'code' &&
          SNIPPETS.map(([label, a, b, sample]) => (
            <button key={label} type="button" className="btn small" onClick={() => insert(a, b, sample)}>
              {label}
            </button>
          ))}
        <label className="btn small">
          Chèn ảnh
          <input
            type="file"
            accept="image/*"
            hidden
            disabled={!!busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f)
                run(async () => {
                  setBusy('Đang tải ảnh…');
                  insert(`<img src="${(await api.upload(f)).url}" alt="">`);
                });
            }}
          />
        </label>
        {folderInput(busy || '📁 Tải thư mục HTML', 'btn small primary')}
      </div>
      {bundles.length > 0 && (
        <ul className="hi-bundles">
          {bundles.map((b, i) => (
            <li key={b.id + i}>
              <span>📁 {b.name}</span>
              <button type="button" className="link" onClick={() => openSource(b.id)}>
                Sửa index.html
              </button>
              {folderInput('Thay thư mục', 'link', b.tag)}
              <a className="link" href={`${BUNDLE_PATH}${b.id}/index.html`} target="_blank" rel="noreferrer">
                Mở riêng
              </a>
              <button type="button" className="link danger" onClick={() => onChange(value.replace(b.tag, ''))}>
                Bỏ
              </button>
            </li>
          ))}
        </ul>
      )}
      {view === 'code' ? (
        <textarea ref={area} className="mono" rows={10} spellCheck={false} aria-label="Mã HTML" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="hi-preview rich" dangerouslySetInnerHTML={{ __html: value || '<p class="muted">Chưa có nội dung.</p>' }} />
      )}
      <small className="muted">Thư mục cần có index.html ở cấp đầu, kèm css, js, ảnh với đường dẫn tương đối. Tối đa 300 file, 50 MB.</small>
    </div>
  );
}
