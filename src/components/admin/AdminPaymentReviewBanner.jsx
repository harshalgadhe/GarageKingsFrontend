import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
const API_BASE_URL = '/api/v1';

export default function AdminPaymentReviewBanner({ revision, onReview }) {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (document.visibilityState === 'hidden') return;
      try {
        const response = await fetch(API_BASE_URL + '/admin/payments/summary', { credentials: 'include', signal: controller.signal });
        if (!response.ok) throw Error('Summary unavailable');
        const result = await response.json();
        if (!Number.isSafeInteger(result.pending) || result.pending < 0 || !Number.isSafeInteger(result.overdue) || result.overdue < 0) throw Error('Invalid summary');
        setSummary(result); setError(false);
      } catch { if (!controller.signal.aborted) setError(true); }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [revision, retry]);
  // Alerts should interrupt only when action is needed, not announce an empty queue.
  if (!error && (!summary || summary.pending === 0)) return null;
  return <section aria-label="Payment reviews" className="admin-review-banner mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-3 text-sm">
    <Bell size={19} aria-hidden="true" className="shrink-0 text-[var(--shop-accent)]" />
    <div className="min-w-0 flex-1" role="status">
      <p className="font-semibold">{error ? 'Payment review count unavailable' : summary.pending + ' payment' + (summary.pending === 1 ? '' : 's') + ' awaiting review'}</p>
      {summary?.overdue > 0 && <p className="mt-1 text-xs text-[var(--shop-muted)]">{summary.overdue} waiting over 24 hours</p>}
    </div>
    {error ? <button className="shop-secondary" onClick={() => setRetry(value => value + 1)}>Retry</button>
      : summary?.pending > 0 && <button className="shop-primary" onClick={onReview}>Review payments</button>}
  </section>;
}
