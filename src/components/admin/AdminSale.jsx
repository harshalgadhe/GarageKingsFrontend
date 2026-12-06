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

  useEffect(() => {
    let active = true;
    getAdminSale().then(data => {
      if (!active) return;
      setSale(data);
      setScope(data.productIds.length ? 'selected' : 'all');
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, []);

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
      setSale(await saveAdminSale({ ...sale, productIds: scope === 'all' ? [] : sale.productIds }));
      setNotice('Sale settings saved.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  const toggle = id => setSale(current => ({
    ...current,
    productIds: current.productIds.includes(id) ? current.productIds.filter(value => value !== id) : [...current.productIds, id],
  }));

  return <section className="max-w-2xl space-y-4">
    <p className="text-sm text-[var(--shop-muted)]">Apply a percentage discount automatically. The catalog price becomes the crossed-out original price.</p>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {!sale && !error && <p role="status">Loading sale settingsÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</p>}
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
          </select>
        </label>
        {scope === 'selected' && <p className="text-sm text-[var(--shop-muted)]">Only selected models that match the inventory type receive the discount.</p>}
      </form>
      {scope === 'selected' && <>
        <form onSubmit={search} className="flex flex-wrap gap-2">
          <input type="search" aria-label="Find a model" placeholder="Model name or SKU" value={query} onChange={event => setQuery(event.target.value)} className="shop-field min-w-0 flex-1 px-3" />
          <button className="shop-secondary" disabled={!query.trim() || searching}>Search</button>
        </form>
        {matches?.length === 0 && <p>No matching models.</p>}
        {matches?.map(model => <label key={model.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={sale.productIds.includes(model.id)} onChange={() => toggle(model.id)} /> <span>{model.name}{model.sku && <span className="ml-2 text-[var(--shop-muted)]">{model.sku}</span>}</span>
        </label>)}
        <details>
          <summary className="shop-back cursor-pointer">{sale.productIds.length} selected</summary>
          {sale.productIds.map(id => <div key={id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            {matches?.find(model => model.id === id)?.name || sale.productNames?.[id] || id}
            <button type="button" className="shop-secondary" onClick={() => toggle(id)}>Remove</button>
          </div>)}
        </details>
      </>}
      <button type="submit" form="percentage-sale" className="shop-primary" disabled={busy || (scope === 'selected' && !sale.productIds.length)}>{busy ? 'SavingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : 'Save sale'}</button>
    </>}
  </section>;
}
