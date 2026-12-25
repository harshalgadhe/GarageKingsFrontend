import { useState } from 'react';
import { reportLatePayment } from '../../lib/db';

export default function ReportLatePayment({ orderId, initiallyOpen = false }) {
  const [fileName, setFileName] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try { await reportLatePayment(orderId, form); setSent(true); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  if (sent) return <p role="status" className="text-sm text-emerald-800">Payment report sent. We’ll verify the transfer and update this order.</p>;

  return <details open={initiallyOpen || undefined} className="w-full rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] px-3">
    <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Report a payment</summary>
    <form onSubmit={submit} className="grid gap-3 pb-3 text-sm">
      <p className="text-[var(--shop-muted)]">If you already paid, upload your original payment screenshot. We’ll check the transfer and whether the models are still available.</p>
      <label className="block font-semibold">Payment screenshot <span aria-hidden="true">*</span>
        <input required name="file" type="file" accept="image/png,image/jpeg,image/webp"
          disabled={busy} onChange={event => setFileName(event.target.files?.[0]?.name || '')}
          className="shop-field mt-2 block h-auto! w-full cursor-pointer p-3 text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#ba202e] file:px-4 file:py-3 file:font-semibold file:text-white" />
        <span className="mt-2 block text-xs font-normal text-[var(--shop-muted)]">{fileName ? 'Screenshot selected. Send it below for review.' : 'Choose a screenshot · JPG, PNG or WebP · Up to 5 MB'}</span>
      </label>
      <label>Bank transaction reference <span className="text-[var(--shop-muted)]">(optional)</span>
        <input name="bankReference" pattern="[A-Za-z0-9]{6,40}" maxLength={40} autoComplete="off" className="shop-field mt-1 w-full px-3" />
      </label>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button disabled={busy || !fileName} className="shop-primary">{busy ? 'Sending…' : 'Send payment report'}</button>
    </form>
  </details>;
}
