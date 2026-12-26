import { useState } from 'react';
import { pendingReminderModels, paymentReminder } from '../../lib/paymentReminder';

export default function PaymentReminder({ order }) {
  const models = pendingReminderModels(order);
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState('');
  if (!models.length) return null;
  const model = models.find(item => item.id === selected) || models[0];
  const message = draft ?? paymentReminder(order, model);
  return <details className="rounded-xl border border-[var(--shop-border)] px-3 text-sm">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Manual balance / shipping reminder</summary>
    <div className="grid gap-3 pb-3">
      <label>Model
        <select className="shop-field mt-1 w-full px-3" value={model.id} onChange={event => { setSelected(event.target.value); setDraft(null); setNotice(''); }}>
          {models.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label>WhatsApp message
        <textarea rows={5} className="shop-field mt-1 w-full px-3 py-2" value={message} onChange={event => { setDraft(event.target.value); setNotice(''); }} />
      </label>
      <p className="text-xs text-[var(--shop-muted)]">Copy and send manually. This does not mark the model as arrived or change its payment eligibility.</p>
      <button type="button" className="shop-secondary justify-self-start" onClick={async () => {
        try { await navigator.clipboard.writeText(message); setNotice('Message copied. Paste it into the customer’s WhatsApp chat.'); }
        catch { setNotice('Select the message above and copy it manually.'); }
      }}>Copy message</button>
      {notice && <p role="status" className="text-xs">{notice}</p>}
    </div>
  </details>;
}
