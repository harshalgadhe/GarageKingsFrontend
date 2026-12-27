import AdminDataGate from './AdminDataGate';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { getAdminCollectorPicks, getAdminProducts, saveAdminCollectorPicks } from '../../lib/db';

export default function AdminCollectorPicks() {
  const [config, setConfig] = useState(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setInitialLoading(true); setError('');
    getAdminCollectorPicks().then(result => { if (active) setConfig(result); })
      .catch(failure => { if (active) setError(failure.message); }).finally(() => { if (active) setInitialLoading(false); });
    return () => { active = false; };
  }, [retry]);

  function edit(transform) {
    setConfig(current => ({ ...current, picks: transform(current.picks) }));
    setNotice('');
  }

  async function search(event) {
    event.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true);
    setError('');
    try { setMatches((await getAdminProducts(1, 15, query.trim())).products || []); }
    catch (failure) { setError(failure.message); }
    finally { setSearching(false); }
  }

  function move(index, change) {
    edit(picks => {
      const reordered = [...picks];
      const [pick] = reordered.splice(index, 1);
      reordered.splice(index + change, 0, pick);
      return reordered;
    });
  }

  async function save() {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      setConfig(await saveAdminCollectorPicks({
        revision: config.revision, picks: config.picks.map(({ productId, note }) => ({ productId, note })),
      }));
      setNotice('Collector Picks saved.');
    } catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  }

  return <AdminDataGate loading={initialLoading} error={error} label="Loading Collector Picks…" onRetry={() => { setInitialLoading(true); setRetry(value => value + 1); }}>
  <section className="max-w-3xl space-y-4">
    <p className="text-sm text-[var(--shop-muted)]">Choose up to 12 models. Available picks appear in this order, and their notes also appear on the product pages. Sold-out picks stay hidden until stock returns.</p>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {!config ? (!error && <p role="status">Loading picks…</p>) : <>
      <form onSubmit={search} className="flex flex-wrap gap-2">
        <input className="shop-field min-w-0 flex-1 px-3" type="search" aria-label="Find a model" placeholder="Model name or SKU" value={query} onChange={event => setQuery(event.target.value)} />
        <button className="shop-secondary" disabled={searching || !query.trim()}>Search</button>
      </form>
      {matches && <ul aria-label="Search results" className="space-y-2">
        {!matches.length && <li>No matching models.</li>}
        {matches.map(model => <li key={model.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--shop-border)] pb-2 text-sm">
          <span className="min-w-0 break-words">{model.name}{model.sku ? ` · ${model.sku}` : ''}</span>
          <button type="button" className="shop-secondary" disabled={saving || config.picks.length >= 12 || config.picks.some(pick => pick.productId === model.id)}
            onClick={() => edit(picks => [...picks, { productId: model.id, name: model.name, note: '', visible: Number(model.stock) > 0 && ['Published', 'Pre-Order', 'Active'].includes(model.status) }])}>Add pick</button>
        </li>)}
      </ul>}
      <ol className="space-y-3">
        {config.picks.map((pick, index) => <li key={pick.productId} className="shop-panel space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="min-w-0 break-words text-sm font-semibold">{index + 1}. {pick.name}</h2>
            <span className="text-xs text-[var(--shop-muted)]">{pick.visible ? 'Visible when saved' : 'Hidden from storefront'}</span>
          </div>
          <label className="block text-sm">Why we picked it
            <textarea className="shop-field mt-1 block w-full px-3 py-2" rows={2} maxLength={300} value={pick.note} disabled={saving}
              onChange={event => edit(picks => picks.map(row => row.productId === pick.productId ? { ...row, note: event.target.value } : row))} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="shop-secondary" aria-label={`Move ${pick.name} up`} disabled={saving || index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /> Up</button>
            <button type="button" className="shop-secondary" aria-label={`Move ${pick.name} down`} disabled={saving || index === config.picks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /> Down</button>
            <button type="button" className="shop-secondary" disabled={saving} onClick={() => edit(picks => picks.filter(row => row.productId !== pick.productId))}>Remove</button>
          </div>
        </li>)}
      </ol>
      <button type="button" className="shop-primary" disabled={saving || config.picks.some(pick => !pick.note.trim())} onClick={save}>{saving ? 'Saving…' : 'Save picks'}</button>
    </>}
  </section>
  </AdminDataGate>;
}
