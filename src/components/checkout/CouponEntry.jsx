import { useId } from 'react';
import { Ticket } from 'lucide-react';

export default function CouponEntry({ code, onCode, coupon, busy, error, onApply, disabled, shippingOnly = false }) {
  const id = useId();
  return <div className="space-y-2 rounded-xl border border-white/10 p-3">
    <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
      <Ticket size={16} aria-hidden="true" /> {shippingOnly ? 'Shipping coupon' : 'Coupon code'}
    </label>
    <div className="flex gap-2">
      <input id={id} value={code} maxLength={24} autoComplete="off" autoCapitalize="characters"
        disabled={disabled || busy} onChange={event => onCode(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          if (!disabled && !busy && code.trim()) onApply();
        }}
        className="shop-field min-w-0 flex-1 px-3 uppercase" placeholder="Enter code" />
      <button type="button" onClick={onApply} disabled={disabled || busy || !code.trim()}
        className="shop-field px-3 disabled:opacity-50">{busy ? 'Applying…' : 'Apply'}</button>
    </div>
    {coupon ? <p role="status" className="text-xs text-emerald-300">{coupon.code} applied</p>
      : <p className="text-xs text-[var(--shop-muted)]">{shippingOnly ? 'Only shipping coupons apply here.' : 'Apply before creating your UPI QR.'}</p>}
    {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
  </div>;
}
