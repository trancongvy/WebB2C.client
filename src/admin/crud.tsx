import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';
import { Modal } from '../components';
import { toast } from '../store';
import { HtmlInput } from './htmlinput';

export type FieldType = 'text' | 'number' | 'checkbox' | 'textarea' | 'html' | 'select' | 'color' | 'image' | 'json' | 'datetime' | 'list' | 'tags' | 'link';
export interface Field<T = Record<string, unknown>> {
  key: string;
  label: string;
  type?: FieldType;
  options?: { value: string | number | null; label: string }[] | ((row: T) => { value: string | number | null; label: string }[]);
  required?: boolean;
  help?: string;
  wide?: boolean;
  /** Không hiện trong bảng danh sách. */
  hideInList?: boolean;
  /** Chỉ hiện trong bảng, không hiện trong form. */
  hideInForm?: boolean;
  render?: (row: T) => ReactNode;
  /** type 'list': các ô của mỗi mục, và mục mới. */
  item?: Field[];
  blank?: Record<string, unknown>;
}

export function ImageInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="image-input">
      <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="URL ảnh hoặc tải lên" />
      <label className="btn small">
        {busy ? '…' : 'Tải ảnh'}
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            try {
              onChange((await api.upload(f)).url);
            } catch (er) {
              toast((er as Error).message, 'err');
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {value && <img src={value} alt="" />}
    </div>
  );
}

/** Máy chủ lưu giờ UTC; ô nhập hiện giờ trên máy người dùng. */
function toLocalInput(v: unknown) {
  if (typeof v !== 'string' || !v) return '';
  const d = new Date(/Z$|[+-]\d\d:\d\d$/.test(v) ? v : v + 'Z');
  return isNaN(+d) ? '' : new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function FieldInput<T extends Record<string, unknown>>({ f, row, set }: { f: Field<T>; row: T; set: (k: string, v: unknown) => void }) {
  const v = row[f.key];
  const opts = typeof f.options === 'function' ? f.options(row) : f.options;
  switch (f.type) {
    case 'checkbox':
      return <input type="checkbox" checked={Boolean(v)} onChange={(e) => set(f.key, e.target.checked)} />;
    case 'number':
      return <input type="number" step="any" value={v == null ? '' : String(v)} onChange={(e) => set(f.key, e.target.value === '' ? null : Number(e.target.value))} />;
    case 'html':
      return <HtmlInput value={(v as string) ?? ''} onChange={(x) => set(f.key, x)} />;
    case 'list':
      return <ListInput f={f as unknown as Field} items={Array.isArray(v) ? v : []} onChange={(x) => set(f.key, x)} />;
    case 'tags':
      return <TagsInput value={Array.isArray(v) ? v : []} onChange={(x) => set(f.key, x)} />;
    case 'link':
      return <input list="site-links" value={(v as string) ?? ''} onChange={(e) => set(f.key, e.target.value)} placeholder="/duong-dan hoặc https://…" />;
    case 'textarea':
    case 'json':
      return <textarea rows={f.type === 'textarea' ? 4 : 10} className={f.type === 'json' ? 'mono' : ''} value={(v as string) ?? ''} onChange={(e) => set(f.key, e.target.value)} />;
    case 'select':
      return (
        <select value={v == null ? '' : String(v)} onChange={(e) => set(f.key, e.target.value === '' ? null : opts?.some((o) => typeof o.value === 'number') ? Number(e.target.value) : e.target.value)}>
          {opts?.map((o) => (
            <option key={String(o.value)} value={o.value == null ? '' : String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case 'color':
      return (
        <span className="color-input">
          <input type="color" value={(v as string) || '#000000'} onChange={(e) => set(f.key, e.target.value)} />
          <input value={(v as string) ?? ''} placeholder="mặc định" onChange={(e) => set(f.key, e.target.value)} />
        </span>
      );
    case 'image':
      return <ImageInput value={(v as string) ?? ''} onChange={(x) => set(f.key, x)} />;
    case 'datetime':
      return <input type="datetime-local" value={toLocalInput(v)} onChange={(e) => set(f.key, e.target.value ? new Date(e.target.value).toISOString() : null)} />;
    default:
      return <input required={f.required} value={(v as string) ?? ''} onChange={(e) => set(f.key, e.target.value)} />;
  }
}

function TagsInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  return (
    <input
      value={text}
      placeholder="cách nhau dấu phẩy"
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split(',').map((x) => x.trim()).filter(Boolean));
      }}
    />
  );
}

type Item = Record<string, unknown>;
/** Danh sách mục (ảnh trượt, banner, câu hỏi…): thêm, xóa, đổi thứ tự, mở từng mục để sửa. */
function ListInput({ f, items, onChange }: { f: Field; items: Item[]; onChange: (v: Item[]) => void }) {
  const [open, setOpen] = useState(-1);
  const move = (i: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    next.splice(to, 0, ...next.splice(i, 1));
    onChange(next);
    setOpen(open === i ? to : open === to ? i : open);
  };
  const name = (x: Item) => (f.item ?? []).filter((k) => !['image', 'color', 'checkbox'].includes(k.type ?? '')).map((k) => String(x[k.key] ?? '').trim()).find((s) => s.length > 2) || String(x[f.item?.[0]?.key ?? ''] || 'Chưa có nội dung');
  return (
    <div className="list-input">
      {items.map((x, i) => (
        <div key={i} className={`li-item${open === i ? ' open' : ''}`}>
          <div className="li-head">
            <button type="button" className="li-name" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
              {i + 1}. {name(x).slice(0, 60)}
            </button>
            <button type="button" className="mini" aria-label="Lên" disabled={i === 0} onClick={() => move(i, i - 1)}>
              ↑
            </button>
            <button type="button" className="mini" aria-label="Xuống" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
              ↓
            </button>
            <button type="button" className="mini danger" aria-label="Xóa mục" onClick={() => (onChange(items.filter((_, j) => j !== i)), setOpen(-1))}>
              ✕
            </button>
          </div>
          {open === i && <RecordForm fields={f.item ?? []} row={x} onChange={(r) => onChange(items.map((y, j) => (j === i ? r : y)))} />}
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => (onChange([...items, { ...f.blank }]), setOpen(items.length))}>
        + Thêm mục
      </button>
    </div>
  );
}

export function RecordForm<T extends Record<string, unknown>>({ fields, row, onChange, extra }: { fields: Field<T>[]; row: T; onChange: (r: T) => void; extra?: ReactNode }) {
  const set = (k: string, v: unknown) => onChange({ ...row, [k]: v });
  return (
    <div className="form admin-form">
      {fields.filter((f) => !f.hideInForm).map((f) =>
        // Không bọc bằng label: bấm vào chỗ trống trong label sẽ kích hoạt nút đầu tiên bên trong.
        f.type === 'html' || f.type === 'list' ? (
          <div key={f.key} className="fld span-2">
            <span>{f.label}</span>
            <FieldInput f={f} row={row} set={set} />
            {f.help && <small className="muted">{f.help}</small>}
          </div>
        ) : (
        <label key={f.key} className={`${f.type === 'checkbox' ? 'check' : ''} ${f.wide || ['html', 'json', 'textarea'].includes(f.type ?? '') ? 'span-2' : ''}`}>
          {f.type !== 'checkbox' && <span>{f.label}{f.required && ' *'}</span>}
          <FieldInput f={f} row={row} set={set} />
          {f.type === 'checkbox' && <span>{f.label}</span>}
          {f.help && <small className="muted">{f.help}</small>}
        </label>
        ),
      )}
      {extra}
    </div>
  );
}

/** Màn hình CRUD chung: bảng + hộp thoại thêm/sửa. */
export function CrudPage<T extends Record<string, unknown> & { id: number }>({
  title,
  endpoint,
  fields,
  defaults,
  listFields,
  toolbar,
  rowActions,
  formExtra,
  filter,
}: {
  title: string;
  endpoint: string;
  fields: Field<T>[];
  defaults: Partial<T>;
  listFields?: string[];
  toolbar?: (reload: () => void) => ReactNode;
  rowActions?: (row: T, reload: () => void) => ReactNode;
  formExtra?: (row: T, set: (r: T) => void) => ReactNode;
  filter?: (rows: T[]) => T[];
}) {
  const [rows, setRows] = useState<T[]>([]);
  const [edit, setEdit] = useState<T | null>(null);
  const [q, setQ] = useState('');
  const load = () => api.get<T[]>(endpoint).then(setRows).catch((e) => toast(e.message, 'err'));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);
  const cols = fields.filter((f) => (listFields ? listFields.includes(f.key) : !f.hideInList && !['html', 'json', 'textarea'].includes(f.type ?? '')));
  const save = async () => {
    if (!edit) return;
    try {
      if (edit.id) await api.put(`${endpoint}/${edit.id}`, edit);
      else await api.post(endpoint, edit);
      toast('Đã lưu');
      setEdit(null);
      load();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  const remove = async (r: T) => {
    if (!confirm('Xóa bản ghi này?')) return;
    try {
      await api.del(`${endpoint}/${r.id}`);
      load();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  let shown = filter ? filter(rows) : rows;
  if (q) shown = shown.filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  const show = (f: Field<T>, r: T) => {
    if (f.render) return f.render(r);
    const v = r[f.key];
    if (f.type === 'checkbox') return v ? '✔' : '';
    if (f.type === 'color') return <span className="swatch" style={{ background: String(v) }} title={String(v)} />;
    if (f.type === 'image') return v ? <img className="thumb" src={String(v)} alt="" /> : '';
    if (f.type === 'select') {
      const opts = typeof f.options === 'function' ? f.options(r) : f.options;
      return opts?.find((o) => o.value === v)?.label ?? String(v ?? '');
    }
    return String(v ?? '');
  };
  return (
    <div>
      <div className="admin-head">
        <h2>{title}</h2>
        <div className="row-end">
          <input placeholder="Tìm…" value={q} onChange={(e) => setQ(e.target.value)} />
          {toolbar?.(load)}
          <button className="btn primary" onClick={() => setEdit({ id: 0, ...defaults } as T)}>
            + Thêm mới
          </button>
        </div>
      </div>
      <div className="box">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              {cols.map((f) => (
                <th key={f.key}>{f.label}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                {cols.map((f) => (
                  <td key={f.key}>{show(f, r)}</td>
                ))}
                <td className="nowrap">
                  {rowActions?.(r, load)}
                  <button className="link" onClick={() => setEdit({ ...r })}>
                    Sửa
                  </button>{' '}
                  <button className="link danger" onClick={() => remove(r)}>
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={edit.id ? `Sửa ${title.toLowerCase()} #${edit.id}` : `Thêm ${title.toLowerCase()}`} onClose={() => setEdit(null)} wide>
          <RecordForm fields={fields} row={edit} onChange={setEdit} extra={formExtra?.(edit, setEdit)} />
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
