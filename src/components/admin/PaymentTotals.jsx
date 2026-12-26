const money = value => value == null || !Number.isFinite(Number(value)) ? '—' : `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function PaymentTotals({ record, receipt = false }) {
  const po = receipt ? ['prebooking', 'mixed'].includes(record.formatType) : !record.orderKind && (record.bookingType === 'pre_order' || record.items?.some(item => item.isPrebook));
  const approved = receipt || ['approved', 'Confirmed', 'Shipped', 'Delivered'].includes(record.status);
  const paidOrDue = receipt ? (record.amountPaid ?? record.totalAmount) : (record.amountDue ?? record.advanceAmount ?? record.totalPrice);
  const pending = receipt ? record.pendingBalance : (record.remainingBalance ?? record.remainingAmount);
  const total = receipt ? (paidOrDue != null && pending != null ? Number(paidOrDue) + Number(pending) : paidOrDue) : record.totalPrice;
  const cancelled = !receipt && ['cancelled', 'payment_timeout'].includes(record.status);
  const label = cancelled ? (po ? 'PO deposit at checkout' : 'Checkout amount') : po ? (record.formatType === 'mixed' ? 'Paid upfront' : approved ? 'PO deposit paid' : 'PO deposit due') : approved ? 'Paid' : 'Amount due';
  return <dl aria-label="Payment totals" className="grid min-w-0 gap-1 text-xs tabular-nums">
    <div className="flex justify-between gap-5"><dt className="text-[var(--shop-muted)]">{label}</dt><dd className="font-semibold text-[var(--shop-text)]">{money(paidOrDue)}</dd></div>
    {po && <div className="flex justify-between gap-5"><dt className="text-[var(--shop-muted)]">{cancelled ? 'Balance at checkout' : 'Pending'}</dt><dd className="font-semibold text-[var(--shop-text)]">{money(pending)}</dd></div>}
    <div className="flex justify-between gap-5"><dt className="text-[var(--shop-muted)]">Total</dt><dd className="font-semibold text-[var(--shop-text)]">{money(total)}</dd></div>
  </dl>;
}
