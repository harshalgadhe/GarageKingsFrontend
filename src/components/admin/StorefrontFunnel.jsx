import { ArrowUpRight } from 'lucide-react';

const analyticsUrl = 'https://analytics.google.com/analytics/web/#/p569300564/reports/intelligenthome';

export default function StorefrontFunnel() {
  return (
    <section className="mb-6 space-y-3 rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-5" aria-labelledby="storefront-analytics">
      <h2 id="storefront-analytics" className="text-lg font-semibold">Storefront analytics</h2>
      <p className="text-sm text-[var(--shop-muted)]">View traffic, shopping activity, and conversions in Google Analytics.</p>
      <a href={analyticsUrl} target="_blank" rel="noopener noreferrer" className="shop-secondary">
        Open Google Analytics <ArrowUpRight size={16} aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </section>
  );
}
