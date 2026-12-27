import AdminDataGate from './AdminDataGate';
import { useEffect, useState } from 'react';
import { getAdminProducts, getAdminSale, saveAdminSale } from '../../lib/db';

export default function AdminSale() {
  const [sale, setSale] = useState(null);
  const [scope, setScope] = useState('all');
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState(null);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setInitialLoading(true); setError('');
    getAdminSale().then(data => {
      if (!active) return;
      setSale({ ...data, excludedProductIds: data.excludedProductIds || [] });
      setScope(data.productIds.length ? 'selected' : data.excludedProductIds?.length ? 'excluded' : 'all');
    }).catch(failure => { if (active) setError(failure.message); }).finally(() => { if (active) setInitialLoading(false); });
    return () => { active = false; };
  }, [retry]);

  async function search(event) {
    event.preventDefault();
    setSearching(true);
    setError('');
    try { setMatches((await getAdminProducts(1, 15, query.trim())).products || []); }
    catch (failure) { setError(failure.message); }
    finally { setSearching(false); }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setSale(await saveAdminSale({ ...sale, productIds: scope === 'selected' ? sale.productIds : [], excludedProductIds: scope === 'excluded' ? sale.excludedProductIds : [] }));
      setNotice('Sale settings saved.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  const listKey = scope === 'excluded' ? 'excludedProductIds' : 'productIds';
  const selected = sale?.[listKey] || [];
  const toggle = id => setSale(current => ({
    ...current,
    [listKey]: selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id],
  }));

  return <AdminDataGate loading={initialLoading} error={error} label="Loading sale settings…" onRetry={() => { setInitialLoading(true); setRetry(value => value + 1); }}>
  <section className="max-w-2xl space-y-4">
    <p className="text-sm text-[var(--shop-muted)]">Apply a percentage discount automatically. The catalog price becomes the crossed-out original price.</p>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {!sale && !error && <p role="status">Loading sale settings…</p>}
    {sale && <>
      <form id="percentage-sale" onSubmit={save} className="shop-panel grid gap-4 p-4">
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={sale.enabled} onChange={event => setSale({ ...sale, enabled: event.target.checked })} /> Enable sale</label>
        <label className="grid gap-1 text-sm">Discount percentage
          <input type="number" required min="1" max="99" step="1" value={sale.percent} onChange={event => setSale({ ...sale, percent: event.target.valueAsNumber || '' })} className="shop-field w-28 px-3" />
        </label>
        <label className="grid gap-1 text-sm">Inventory type
          <select value={sale.inventoryType} onChange={event => setSale({ ...sale, inventoryType: event.target.value })} className="shop-field px-3">
            <option value="stock">In-stock models only</option>
            <option value="preorder">Pre-orders only</option>
            <option value="all">In-stock models and pre-orders</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">Apply to
          <select value={scope} onChange={event => setScope(event.target.value)} className="shop-field px-3">
            <option value="all">All products</option>
            <option value="selected">Selected products</option>
            <option value="excluded">All except selected products</option>
          </select>
        </label>
        {scope === 'selected' && <p className="text-sm text-[var(--shop-muted)]">Only selected models that match the inventory type receive the discount.</p>}
      </form>
      {scope !== 'all' && <>
        {scope === 'excluded' && <p className="text-sm">Select models to exclude from this sale.</p>}
        <form onSubmit={search} className="flex flex-wrap gap-2">
          <input type="search" aria-label="Find a model" placeholder="Model name or SKU" value={query} onChange={event => setQuery(event.target.value)} className="shop-field min-w-0 flex-1 px-3" />
          <button className="shop-secondary" disabled={!query.trim() || searching}>Search</button>
        </form>
        {matches?.length === 0 && <p>No matching models.</p>}
        {matches?.map(model => <label key={model.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={selected.includes(model.id)} onChange={() => toggle(model.id)} /> <span>{model.name}{model.sku && <span className="ml-2 text-[var(--shop-muted)]">{model.sku}</span>}</span>
        </label>)}
        <details>
          <summary className="shop-back cursor-pointer">{selected.length} {scope === 'excluded' ? 'excluded' : 'selected'}</summary>
          {selected.map(id => <div key={id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            {matches?.find(model => model.id === id)?.name || sale.productNames?.[id] || id}
            <button type="button" className="shop-secondary" onClick={() => toggle(id)}>Remove</button>
          </div>)}
        </details>
      </>}
      <button type="submit" form="percentage-sale" className="shop-primary" disabled={busy || (scope !== 'all' && !selected.length)}>{busy ? 'Saving…' : 'Save sale'}</button>
    </>}
  </section>
  </AdminDataGate>;
}
