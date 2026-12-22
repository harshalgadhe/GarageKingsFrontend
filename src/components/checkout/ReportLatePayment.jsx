import { useState } from 'react';
import { reportLatePayment } from '../../lib/db';

export default function ReportLatePayment({ orderId, initiallyOpen = false }) {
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
      <p className="text-[var(--shop-muted)]">If you already paid, upload your screenshot and enter the bank reference. We’ll check the transfer and whether the models are still available.</p>
      <label>Bank transaction reference
        <input required name="bankReference" pattern="[A-Za-z0-9]{6,40}" maxLength={40} autoComplete="off" className="shop-field mt-1 w-full px-3" />
      </label>
      <label>Payment screenshot
        <input required name="file" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" />
      </label>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button disabled={busy} className="shop-primary">{busy ? 'Sending…' : 'Send payment report'}</button>
    </form>
  </details>;
}
