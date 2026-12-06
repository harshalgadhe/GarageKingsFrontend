import { useEffect, useState } from 'react';
import { storefrontFunnel } from '../../lib/db';

export default function StorefrontFunnel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { storefrontFunnel().then(setData).catch(err => setError(err.message)); }, []);
  const rate = value => data.orders ? `${(100 * value / data.orders).toFixed(1)}%` : '—';
  return (
    <section className="mb-6 space-y-3 rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-5" aria-label="Storefront funnel">
      <h2 className="text-lg font-semibold">Storefront funnel</h2>
      {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : !data ? <p className="text-sm text-[var(--shop-muted)]">Loading metrics…</p> : <>
        <p className="text-xs text-[var(--shop-muted)]">Last 7 calendar days (IST) · {data.since} to {data.through}</p>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[
            ['Product views', data.product_views], ['Cart adds', data.cart_adds], ['Checkout visits', data.checkout_visits],
            ['Orders placed', data.orders], ['Proof uploaded', data.proofs], ['Approved orders', data.approved],
          ].map(([label, value]) => <div key={label} className="rounded-lg border border-[var(--shop-border)] p-3">
            <dt className="text-xs text-[var(--shop-muted)]">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{Number(value).toLocaleString('en-IN')}</dd>
          </div>)}
        </dl>
        <p className="text-sm">Orders with proof {rate(data.proofs)} · Orders approved {rate(data.approved)}</p>
        <p className="text-xs text-[var(--shop-muted)]">Views, adds, and visits count interactions, including repeats. Shipping-only orders are excluded from order rates.</p>
      </>}
    </section>
  );
}
