import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createGarageShipment, getGarage, quoteCoupon, startPreorderBalance } from '../../lib/db';
import ShippingAddress, { useDeliveryAddress } from '../checkout/ShippingAddress';
import ModelThumbnail from './ModelThumbnail';
import CouponEntry from '../checkout/CouponEntry';

const labels = { held: 'Ready to ship', waiting: 'Waiting for arrival', balance_due: 'Arrived · Balance due', shipping_payment: 'Shipment payment pending', balance_payment: 'Balance payment pending', packing: 'Preparing to ship' };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export default function Garage({ active, savedProfile, onAddressSaved }) {
  const navigate = useNavigate();
  const [garage, setGarage] = useState(null);
  const [selected, setSelected] = useState([]);
  const delivery = useDeliveryAddress(savedProfile);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(null);
  const [error, setError] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');
  const shippingTotal = Math.max(0, (garage?.shippingFee || 0) - (coupon?.discount || 0));
  const items = garage?.items ?? [];
  const selectedCount = items.reduce((count, item) => count + (selected.includes(item.id) ? Number(item.quantity || 1) : 0), 0);
  const groups = [
    { title: 'Ready to ship', items: items.filter(item => item.status === 'held') },
    { title: 'Waiting or in progress', items: items.filter(item => item.status !== 'held') },
  ];
  const balancesByItem = new Map((garage?.payableBalances || []).map(balance => [balance.itemIds?.[0], balance]));
  useEffect(() => {
    if (!active) return;
    let subscribed = true;
    let loading = false;
    async function refresh() {
      if (loading || document.visibilityState === 'hidden') return;
      loading = true;
      try {
        const data = await getGarage();
        if (!subscribed) return;
        const items = (data.items || []).filter(item => !['shipped', 'delivered'].includes(item.status));
        setGarage({ ...data, items });
        const available = new Set(items.filter(item => item.status === 'held').map(item => item.id));
        setSelected(previous => previous.filter(id => available.has(id)));
        setError('');
      } catch (err) {
        if (subscribed) setError(err.message);
      } finally {
        loading = false;
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      subscribed = false;
      window.removeEventListener('focus', refresh);
    };
  }, [active]);

  async function applyCoupon() {
    setCouponBusy(true);
    setCouponError('');
    try { setCoupon(await quoteCoupon(couponCode, { orderKind: 'garage_shipment' })); }
    catch (err) { setCoupon(null); setCouponError(err.message); }
    finally { setCouponBusy(false); }
  }

  async function payBalance(orderId) {
    if (paying || busy) return;
    setPaying(orderId);
    setError('');
    try {
      await startPreorderBalance(orderId);
      navigate('/checkout');
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(null);
    }
  }

  const submit = async event => {
    event.preventDefault();
    if (busy || paying || couponBusy || !selected.length || garage?.shippingFee == null || !delivery.ready) return;
    setBusy(true);
    setError('');
    try {
      const result = await createGarageShipment({ itemIds: selected, shippingAddress: delivery.address,
        shippingPhone: delivery.phone, shippingRecipient: delivery.recipient, shippingQuote: garage.shippingFee,
        ...(coupon ? { couponCode: coupon.code, couponQuote: coupon.discount } : {}) });
      if (result.paymentStatus === 'not_required') {
        setSelected([]);
        setCoupon(null);
        setCouponCode('');
        setBusy(false);
        navigate('/account#website-orders');
      } else navigate('/checkout');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <section id="my-garage" className="scroll-mt-20 space-y-4" aria-label="My Garage">
      <h2 className="text-xl font-semibold">My Garage</h2>
      <p className="text-sm text-[var(--shop-muted)]">Choose the models you want to ship together to one address. The others stay in your Garage.</p>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {!garage && !error && <p className="text-sm text-[var(--shop-muted)]">Loading your Garage…</p>}
      {garage?.items.length === 0 && <p className="rounded-xl border border-[var(--shop-border)] p-4 text-sm text-[var(--shop-muted)]">No models in your Garage. Track shipped orders in Orders.</p>}
      <form onSubmit={submit} className="space-y-3">
        {groups.filter(group => group.items.length > 0).map(group => <section key={group.title} className="space-y-2" aria-label={group.title}>
          <h3 className="text-base font-semibold">{group.title}</h3>
          <div className="garage-shelf">
          {group.items.map(item => {
            const balance = balancesByItem.get(item.id);
            return <article key={item.id} className="garage-shelf__item" data-selected={selected.includes(item.id)}>
            <ModelThumbnail item={item} shelf />
            <div className="min-w-0 p-3">
              <h4 className="shop-line-name" title={item.name}>{item.name}</h4>
              <p className="mt-1 text-xs text-[var(--shop-muted)]">Qty {item.quantity} · <span>{labels[item.status] || item.status}</span></p>
              {item.status === 'held' && <label className="garage-shelf__select">
                <input type="checkbox" aria-label={`Select ${item.name} for shipping`} checked={selected.includes(item.id)}
                  disabled={busy || Boolean(paying) || (!selected.includes(item.id) && selected.length >= 20)}
                  onChange={event => setSelected(ids => event.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
                Select for shipping
              </label>}
              {balance && <div className="mt-3">
                {balance.itemIds.length > 1 && <p className="mb-2 text-xs text-[var(--shop-muted)]">Covers {balance.itemIds.length} models that have arrived for this order.</p>}
                <button type="button" className="shop-primary w-full sm:w-auto" disabled={Boolean(paying) || busy} onClick={() => payBalance(balance.orderId)}>
                  {paying === balance.orderId ? 'Starting checkout…' : `Pay balance · ₹${balance.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                </button>
              </div>}
            </div>
          </article>;
          })}
          </div>
        </section>)}
        {selected.length > 0 && <div className="space-y-4 rounded-xl border border-[var(--shop-border)] p-4">
          <p role="status" className="text-base font-semibold">
            {garage.shippingFee == null ? `${selectedCount} selected`
              : `Ship ${selectedCount} ${selectedCount === 1 ? 'model' : 'models'}${selectedCount > 1 ? ' together' : ''} ${shippingTotal === 0 ? 'for free' : `for ${money.format(shippingTotal)}`}`}
          </p>
          {garage.shippingFee != null && <CouponEntry code={couponCode} coupon={coupon} busy={couponBusy} error={couponError} disabled={busy} shippingOnly
            onCode={value => { setCouponCode(value); setCoupon(null); setCouponError(''); }} onApply={applyCoupon} />}
          <ShippingAddress delivery={delivery} disabled={busy} onSaved={onAddressSaved} />
          {garage.shippingFee == null ? <p className="text-sm">Contact GarageKings to arrange delivery.</p>
            : <button disabled={busy || Boolean(paying) || couponBusy || !delivery.ready} className="shop-purchase min-h-11 w-full rounded-xl px-4 text-sm font-semibold sm:w-auto">
              {busy ? 'Preparing shipment…' : shippingTotal === 0 ? 'Confirm shipment' : 'Continue to shipping payment'}
            </button>}
        </div>}
      </form>
    </section>
  );
}
