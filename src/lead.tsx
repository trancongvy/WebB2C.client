import { useState } from 'react';
import { api } from './api';
import { useCustomer } from './store';

const TEXT = {
  booking: { button: 'Gửi yêu cầu đặt lịch', note: 'Yêu cầu thêm (giờ đón, phòng, trẻ em…)' },
  lead: { button: 'Gửi đăng ký tư vấn', note: 'Bạn cần tư vấn thêm gì?' },
  contact: { button: 'Gửi lời nhắn', note: 'Nội dung' },
};

/** Biểu mẫu để lại thông tin: tư vấn/lái thử, đặt lịch theo ngày, liên hệ. */
export function LeadForm({ type, productId, optionText }: { type: 'booking' | 'lead' | 'contact'; productId?: number; optionText?: string }) {
  const customer = useCustomer();
  const [f, setF] = useState({ name: customer?.fullName ?? '', phone: customer?.phone ?? '', email: customer?.email ?? '', date: '', quantity: '2', note: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  if (msg) return <div className="ok-note">✅ {msg}</div>;
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  return (
    <form
      className="form grid-2 lead-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr('');
        setBusy(true);
        try {
          const r = await api.post<{ message: string }>('/api/leads', { ...f, type, productId, optionText, date: f.date || null, quantity: type === 'booking' ? Number(f.quantity) || 1 : 1 });
          setMsg(r.message);
        } catch (er) {
          setErr((er as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Họ tên *<input required maxLength={200} value={f.name} onChange={set('name')} />
      </label>
      <label>
        Số điện thoại *<input required type="tel" maxLength={20} value={f.phone} onChange={set('phone')} />
      </label>
      {type === 'booking' && (
        <>
          <label>
            Ngày đi / nhận phòng *<input required type="date" min={today} value={f.date} onChange={set('date')} />
          </label>
          <label>
            Số khách *<input required type="number" min={1} max={999} value={f.quantity} onChange={set('quantity')} />
          </label>
        </>
      )}
      {type === 'lead' && (
        <label className="span-2">
          Ngày muốn đến cửa hàng
          <input type="date" min={today} value={f.date} onChange={set('date')} />
        </label>
      )}
      <label className="span-2">
        {TEXT[type].note}
        <textarea rows={3} maxLength={2000} value={f.note} onChange={set('note')} />
      </label>
      {err && <div className="err span-2">{err}</div>}
      <button className="btn primary big span-2" disabled={busy}>
        {busy ? 'Đang gửi…' : TEXT[type].button}
      </button>
    </form>
  );
}
