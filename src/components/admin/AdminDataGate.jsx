import { useEffect, useState } from 'react';
import PageLoader from '../PageLoader';

// Only replace the initial view. A refresh must not unmount an open form or
// turn already-known figures into zeroes while the next request is pending.
export default function AdminDataGate({ loading, error = '', label, onRetry, showRefreshError = false, children }) {
  const [hasContent, setHasContent] = useState(!loading && !error);
  useEffect(() => { if (!loading && !error) setHasContent(true); }, [loading, error]);
  if (!hasContent && loading) return <PageLoader label={label} />;
  const failure = error && <div className="space-y-3 rounded-xl border border-[var(--shop-border)] p-5">
    <p role="alert" className="text-sm text-[var(--shop-text)]">{error}</p>
    {onRetry && <button type="button" className="shop-secondary" onClick={onRetry}>Try again</button>}
  </div>;
  if (!hasContent && error) return failure;
  return <div aria-busy={loading || undefined}>
    {showRefreshError && failure}
    {children}
    {loading && <span role="status" className="sr-only">Updating data…</span>}
  </div>;
}
