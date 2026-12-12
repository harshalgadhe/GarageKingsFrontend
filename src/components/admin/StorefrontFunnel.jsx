import { useEffect, useRef, useState } from 'react';
import { getStorefrontAnalytics } from '../../lib/db';

export default function StorefrontFunnel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const reportRequest = useRef(null);
  useEffect(() => {
    let active = true;
    reportRequest.current ??= getStorefrontAnalytics();
    reportRequest.current.then(report => { if (active) setData(report); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);
  return (
    <section className="mb-6 space-y-3 rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-5" aria-label="Storefront analytics">
      <h2 className="text-lg font-semibold">Storefront analytics</h2>
      {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : !data ? <p role="status" className="text-sm text-[var(--shop-muted)]">Loading Google Analytics…</p> : data.status !== 'ready' ? (
        <p role="status" className="text-sm text-[var(--shop-muted)]">Connect the GA4 property to see storefront analytics here.</p>
      ) : <>
        <p className="text-xs text-[var(--shop-muted)]">Google Analytics · Last 7 complete days{data.timeZone ? ` · ${data.timeZone}` : ''}</p>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[
            ['Page views', data.counts.page_view], ['Product views', data.counts.view_item],
            ['Cart adds', data.counts.add_to_cart], ['Checkout starts', data.counts.begin_checkout],
            ['Tracked clicks', data.counts.storefront_click],
          ].map(([label, value]) => <div key={label} className="rounded-lg border border-[var(--shop-border)] p-3">
            <dt className="text-xs text-[var(--shop-muted)]">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{Number(value).toLocaleString('en-IN')}</dd>
          </div>)}
        </dl>
        <p className="text-xs text-[var(--shop-muted)]">Counts include repeat interactions and reflect shoppers who allow analytics.</p>
      </>}
    </section>
  );
}
