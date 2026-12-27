import AdminDataGate from './AdminDataGate';
import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { createCoupon, disableCoupon, getAdminProducts, getCoupons } from '../../lib/db';

const input = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[#b8afa4] bg-[var(--shop-surface)] px-3 text-base text-[var(--shop-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a5252e]';
const formatDate = value => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
function couponDate(values, key, fallbackTime) {
  const day = values.get(`${key}Date`);
  if (!day) return undefined;
  const value = new Date(`${day}T${values.get(`${key}Time`) || fallbackTime}+05:30`);
  if (!Number.isFinite(value.getTime())) throw new Error('Choose a valid coupon date.');
  return value.toISOString();
}

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState([]);
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [scope, setScope] = useState('all');
  const [discountScope, setDiscountScope] = useState('products');
  const [audience, setAudience] = useState('all');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const loadCoupons = async () => {
    setInitialLoading(true); setError('');
    try { setCoupons(await getCoupons()); }
    catch (err) { setError(err.message || 'Could not load coupons.'); }
    finally { setInitialLoading(false); }
  };
  useEffect(() => { loadCoupons(); }, []);
  useEffect(() => {
    if (discountScope !== 'products' || scope === 'all') return;
    let active = true;
    const timer = setTimeout(() => {
      getAdminProducts(1, 12, search).then(data => { if (active) setProducts(data.products || []); })
        .catch(err => { if (active) setError(err.message); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [discountScope, scope, search]);

  const save = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const customerEmails = String(values.get('emails') || '').split(/[\n,]+/).map(email => email.trim()).filter(Boolean);
    if ((discountScope === 'products' && scope !== 'all' && !selected.length) || (audience === 'selected' && !customerEmails.length)) {
      setError('Select the applicable models or enter eligible customer emails before saving.');
      return;
    }
    setBusy(true); setError(''); setMessage('');
    try {
      const expiresAt = couponDate(values, 'end', '23:59');
      const startsAt = couponDate(values, 'start', '00:00');
      if (!expiresAt) throw new Error('Choose an expiry date.');
      const saved = await createCoupon({
        code: values.get('code'), type: values.get('type'), value: values.get('value'), scope: discountScope,
        minimumSpend: values.get('minimumSpend') || 0, maxDiscount: values.get('maxDiscount') || null,
        maxUses: values.get('maxUses'), expiresAt, startsAt, oncePerCustomer: values.has('oncePerCustomer'),
        customerEmails: audience === 'selected' ? customerEmails : [],
        productIds: discountScope === 'products' && scope === 'selected' ? selected.map(product => product.id) : [],
        excludedProductIds: discountScope === 'products' && scope === 'excluded' ? selected.map(product => product.id) : [],
      });
      setCoupons(items => [saved, ...items]);
      setMessage(`Coupon ${saved.id} created.`);
      setSelected([]); setScope('all'); setDiscountScope('products'); setAudience('all'); form.reset();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <AdminDataGate loading={initialLoading} error={error} label="Loading coupons…" onRetry={loadCoupons}>
    <section className="max-w-3xl space-y-4 rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-5 [color-scheme:light]" aria-label="Coupons">
      <h2 className="text-xl font-semibold">Coupons</h2>
      {message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Code <span className="text-[var(--shop-muted)]">(blank to generate)</span><input name="code" maxLength={24} className={input} /></label>
          <label className="text-sm">Applies to<select value={discountScope} onChange={event => setDiscountScope(event.target.value)} className={input}><option value="products">Products only</option><option value="shipping">Shipping only</option></select></label>
          <label className="text-sm">Discount type<select name="type" className={input}><option value="fixed">Fixed amount (₹)</option><option value="percent">Percentage (%)</option></select></label>
          <label className="text-sm">Discount value<input type="number" name="value" min="0.01" step="0.01" required className={input} /></label>
          <label className="text-sm">Total uses<input type="number" name="maxUses" min="1" max="1000000" defaultValue="1" required className={input} /></label>
          <label className="text-sm">{discountScope === 'shipping' ? 'Minimum shipping charge (₹)' : 'Minimum eligible product spend (₹)'}<input type="number" name="minimumSpend" min="0" step="0.01" className={input} /></label>
          <label className="text-sm">Maximum discount (₹), optional<input type="number" name="maxDiscount" min="0.01" step="0.01" className={input} /></label>
          <fieldset className="grid grid-cols-2 gap-2 sm:col-span-2">
            <legend className="mb-1 flex items-center gap-2 text-sm"><CalendarDays size={16} aria-hidden="true" /> Schedule (India time)</legend>
            <label className="text-sm">Start date (optional)<input type="date" name="startDate" className={input} /></label>
            <label className="text-sm">Start time<input type="time" name="startTime" className={input} /></label>
            <label className="text-sm">Expiry date<input type="date" name="endDate" required className={input} /></label>
            <label className="text-sm">Expiry time<input type="time" name="endTime" defaultValue="23:59" className={input} /></label>
          </fieldset>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="oncePerCustomer" defaultChecked className="accent-[#a5252e]" /> One use per customer</label>
          <label className="text-sm">Eligible customers<select value={audience} onChange={e => setAudience(e.target.value)} className={input}><option value="all">All customers</option><option value="selected">One or more email addresses</option></select></label>
          {discountScope === 'products' && <label className="text-sm">Eligible products<select value={scope} onChange={e => { setScope(e.target.value); setSelected([]); }} className={input}><option value="all">All eligible models</option><option value="selected">Selected models</option><option value="excluded">All except selected models</option></select></label>}
        </div>
        {audience === 'selected' && <label className="block text-sm">Customer emails <span className="text-[var(--shop-muted)]">(comma or line separated)</span><textarea name="emails" rows={3} required className={input} /></label>}
        {discountScope === 'products' && scope !== 'all' && <div className="space-y-2">
          {scope === 'excluded' && <p className="text-sm">Select models to exclude from this coupon.</p>}
          <label className="block text-sm">Find models<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or SKU" className={input} /></label>
          <div className="max-h-48 overflow-y-auto rounded-lg border border-[var(--shop-border)] p-2">
            {products.map(product => <label key={product.id} className="flex items-center gap-2 p-2 text-sm">
              <input type="checkbox" checked={selected.some(item => item.id === product.id)}
                onChange={event => setSelected(items => event.target.checked ? [...items, product] : items.filter(item => item.id !== product.id))} />
              {product.name}{product.sku ? ` · ${product.sku}` : ''}
            </label>)}
          </div>
          {selected.map(item => <button type="button" key={item.id} className="mr-2 rounded border border-[var(--shop-border)] px-2 py-1 text-xs"
            onClick={() => setSelected(items => items.filter(product => product.id !== item.id))}>{item.name} ×</button>)}
        </div>}
        <p className="text-xs text-[var(--shop-muted)]">One code per order. Product coupons exclude shipping and pre-order deposits. Shipping coupons discount delivery only.</p>
        <button disabled={busy} className="min-h-11 rounded-xl bg-[#a5252e] px-4 text-sm font-semibold text-[#fff] hover:bg-[#8d1d26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a5252e] disabled:opacity-50">Create coupon</button>
      </form>
      {coupons.map(coupon => <article key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--shop-border)] p-3 text-sm">
        <div><strong>{coupon.id}</strong> · {coupon.type === 'fixed' ? `₹${coupon.value}` : `${coupon.value}%`}
          <p className="mt-1 text-xs text-[var(--shop-muted)]">{coupon.uses}/{coupon.maxUses} used or reserved · Expires {formatDate(coupon.expiresAt)}</p>
          <p className="mt-1 text-xs text-[var(--shop-muted)]">{coupon.customerEmails.length || 'All'} customers · {coupon.scope === 'shipping' ? 'Shipping only' : `${coupon.productIds.length || 'All'} models`}</p>
          {coupon.excludedProductIds?.length > 0 && <p className="text-xs text-[var(--shop-muted)]">{coupon.excludedProductIds.length} models excluded</p>}
        </div>
        {coupon.active ? <button type="button" disabled={busy} className="shop-secondary text-red-800" onClick={async () => {
          setBusy(true); setError('');
          try { await disableCoupon(coupon.id); setCoupons(items => items.map(item => item.id === coupon.id ? { ...item, active: false } : item)); }
          catch (err) { setError(err.message); }
          finally { setBusy(false); }
        }}>Disable</button> : <span className="text-[var(--shop-muted)]">Disabled</span>}
      </article>)}
    </section>
    </AdminDataGate>
  );
}
