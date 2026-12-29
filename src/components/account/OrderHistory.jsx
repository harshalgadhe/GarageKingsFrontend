import { ChevronDown, Download } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ModelThumbnail from './ModelThumbnail';
import ReportLatePayment from '../checkout/ReportLatePayment';
import CancelUnpaidOrder from '../checkout/CancelUnpaidOrder';
import { startPreorderBalance } from '../../lib/db';
import { courierTrackingPage } from '../../lib/tracking';

const trackingParcels = order => order.parcels?.length ? order.parcels : order.trackingNumber ? [order] : [];
const trackingLink = parcel => parcel.trackingUrl?.startsWith('https://') ? parcel.trackingUrl : courierTrackingPage(parcel.courierPartner);

function ShipmentTracking({ order }) {
  const [notice, setNotice] = useState('');
  const parcels = trackingParcels(order);

  async function copy(value, label) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement('textarea');
        field.value = value;
        field.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(field);
        const previousFocus = document.activeElement;
        try {
          field.select();
          if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
        } finally {
          field.remove();
          previousFocus?.focus();
        }
      }
      setNotice(`${label} copied`);
    } catch {
      setNotice(`Select the ${label.toLowerCase()} to copy it manually.`);
    }
  }

  if (!parcels.length) return null;
  return <div className="mt-3 grid gap-3">
    {parcels.map((parcel, index) => {
      const url = trackingLink(parcel);
      return <section key={`${parcel.courierPartner}:${parcel.trackingNumber}`} className="min-w-0 rounded-lg border border-[var(--shop-border)] p-3">
        {parcels.length > 1 && <h4 className="mb-1 font-semibold">Parcel {index + 1}</h4>}
        {parcel.courierPartner && <p className="select-all [overflow-wrap:anywhere]">{parcel.courierPartner}</p>}
        <p className="select-all [overflow-wrap:anywhere]">Tracking number {parcel.trackingNumber}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {parcel.courierPartner && <button type="button" onClick={() => copy(parcel.courierPartner, 'Courier name')} className="shop-secondary">Copy courier</button>}
          <button type="button" onClick={() => copy(parcel.trackingNumber, 'Tracking number')} className="shop-secondary">Copy tracking number</button>
          {url && <a className="shop-secondary" href={url} target="_blank" rel="noopener noreferrer">Track package<span className="sr-only"> (opens in a new tab)</span></a>}
        </div>
      </section>;
    })}
    <p role="status" className={notice ? 'text-sm' : 'sr-only'}>{notice}</p>
  </div>;
}

const statuses = {
  late_payment_review: 'Late payment under review', payment_refunded: 'Refund recorded',
  payment_pending: 'Awaiting payment', payment_review: 'Payment under review', payment_rejected: 'Payment proof rejected',
  approved: 'Payment approved', cancelled: 'Cancelled',
};
const fulfillmentLabels = {
  shipping_payment: 'Shipment payment pending', packing: 'Preparing to ship', shipped: 'Shipped', delivered: 'Delivered',
  held: 'In My Garage', waiting: 'Waiting for arrival',
  balance_due: 'Balance due',
};
function fulfillmentLabel(order, lineStates) {
  if (order.status !== 'approved') return null;
  if (fulfillmentLabels[order.fulfillmentStatus]) return fulfillmentLabels[order.fulfillmentStatus];
  if (order.fulfillmentMode !== 'hold' || !lineStates.length) return null;
  if (lineStates.every(state => state === 'delivered')) return 'Delivered';
  if (lineStates.every(state => state === 'shipped' || state === 'delivered')) return 'Shipped';
  if (lineStates.some(state => state === 'shipped' || state === 'delivered')) return 'Partially shipped';
  if (lineStates.every(state => state === 'packing')) return 'Preparing to ship';
  if (lineStates.some(state => state === 'shipping_payment' || state === 'packing')) return 'Shipment in progress';
  if (lineStates.includes('balance_due')) return 'Balance due';
  return lineStates.includes('waiting') ? 'Waiting for arrival' : 'In My Garage';
}
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const shortDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });
const orderDate = order => Date.parse(order.createdAt || order.created_at);
const itemName = item => item.name || item.productName || item.product_name || 'Model';
const itemQuantity = item => item.quantity || item.qty || 1;
const orderTypes = { all: 'All orders', preorder: 'Pre-orders', stock: 'In stock', shipments: 'Shipments', expired: 'Expired payments' };
const typeOf = order => order.orderKind === 'garage_shipment' ? 'shipments'
  : order.orderKind === 'preorder_balance' || order.bookingType === 'pre_order' || order.items?.some(item => item.isPrebook) ? 'preorder' : 'stock';
const pageSize = 8;

export default function OrderHistory({ orders, initialFilter = 'all', focusOrderId = '', preview = false }) {
  const [filter, setFilter] = useState(initialFilter);
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const sorted = [...(orders || [])].sort((a, b) => (orderDate(b) || 0) - (orderDate(a) || 0));
  const references = new Map(sorted.map(order => [order.id, order.orderNumber || order.id]));
  const filtered = sorted.filter(order => {
    if (focusOrderId) return order.id === focusOrderId;
    if (order.paymentExpired) return filter === 'expired';
    return filter === 'all' || typeOf(order) === filter ||
      (filter === 'stock' && !order.orderKind && order.items?.some(item => item.isPrebook === false));
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleOrders = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const shipmentsByItem = new Map();
  for (const shipment of sorted) {
    if (shipment.orderKind !== 'garage_shipment' || shipment.status === 'cancelled') continue;
    for (const itemId of shipment.garageItemIds || []) {
      if (!shipmentsByItem.has(itemId)) shipmentsByItem.set(itemId, shipment);
    }
  }
  async function payBalance(order) {
    if (paying) return;
    setPaying(order.id);
    setError('');
    try {
      await startPreorderBalance(order.id);
      navigate('/checkout');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPaying(null);
    }
  }
  return <section id="website-orders" className="scroll-mt-20 space-y-3" aria-labelledby="orders-heading">
    <h2 id="orders-heading" className="text-xl font-semibold">Your orders</h2>
    {focusOrderId && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p>{filtered.length ? 'Showing the linked order.' : orders ? 'This order is not available in this account.' : 'Loading the linked order...'}</p>
      <Link className="shop-secondary" to="/account#website-orders">View all orders</Link>
    </div>}
    {!focusOrderId && <div role="group" aria-label="Filter orders" className="account-order-filters">
      {Object.entries(orderTypes).filter(([key]) => key !== 'expired' || sorted.some(order => order.paymentExpired)).map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key}
        className={`min-h-11 rounded-full border px-2 text-sm sm:px-3 ${filter === key ? 'border-[#e6c879] text-[#805d23]' : 'border-[var(--shop-border)] text-[var(--shop-muted)]'}`}
        onClick={() => { setFilter(key); setPage(1); }}>{label}</button>)}
    </div>}
    {!orders && <p role="status" className="text-sm text-[var(--shop-muted)]">Loading orders…</p>}
    {orders && !sorted.length && <div className="mt-3 grid justify-items-start gap-3"><p className="text-sm text-[var(--shop-muted)]">No orders yet.</p><Link to="/marketplace" className="shop-secondary">Browse models</Link></div>}
    {!focusOrderId && sorted.length > 0 && !filtered.length && <p className="text-sm text-[var(--shop-muted)]">No orders in this category.</p>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {visibleOrders.map(order => {
      const items = order.items || [];
      const totalQuantity = items.reduce((sum, item) => sum + (Number(itemQuantity(item)) || 0), 0);
      const first = items[0];
      const date = orderDate(order);
      const reference = order.orderNumber || order.id;
      const canPay = ['payment_pending', 'payment_rejected'].includes(order.status) && Date.parse(order.paymentDueAt) > Date.now();
      const hasReceipt = order.status === 'approved' && order.receiptId;
      const canPayBalance = order.payableBalance > 0;
      const pendingBalance = order.status === 'approved' && !order.orderKind ? Number(order.remainingBalance) : 0;
      const sourceReferences = order.orderKind === 'garage_shipment'
        ? [...new Set((order.garageItemIds || []).map(id => references.get(id.split(':')[0])).filter(Boolean))] : [];
      const lineShipments = !order.orderKind && order.status === 'approved' && order.fulfillmentMode === 'hold'
        ? items.map((_, index) => shipmentsByItem.get(`${order.id}:${index + 1}`)) : [];
      const lineStates = lineShipments.map((shipment, index) => {
        if (shipment) return shipment.status === 'approved' ? shipment.fulfillmentStatus : 'shipping_payment';
        const id = `${order.id}:${index + 1}`;
        const item = items[index];
        if (!item.isPrebook || order.balancePaidItemIds?.includes(id)) return 'held';
        if (!order.arrivedPreorderItemIds?.includes(id)) return 'waiting';
        return Number(item.unitPrice) > Number(item.unitPayableNow ?? item.unitPrice) ? 'balance_due' : 'held';
      });
      const fulfillment = fulfillmentLabel(order, lineStates);
      const parcels = trackingParcels(order);
      const directTracking = parcels.length === 1 ? trackingLink(parcels[0]) : null;
      const canRequestShipment = order.status === 'approved' && lineStates.includes('held') && !canPayBalance && !parcels.length;
      const total = order.totalPrice ?? order.total_price ?? order.amountDue;
      return <article key={order.id} className="shop-panel space-y-3 p-4 text-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--shop-surface)] px-2.5 py-1 font-semibold">{order.paymentExpired ? 'Payment expired' : order.paymentStatus === 'not_required' ? 'No payment required' : statuses[order.status] || order.status?.replaceAll('_', ' ') || 'Order placed'}</span>
            {fulfillment && <span className="rounded-full bg-[#e6c879]/10 px-2.5 py-1 font-semibold text-[#805d23]">{fulfillment}</span>}
            {Number.isFinite(date) && <time className="text-[var(--shop-muted)]" dateTime={new Date(date).toISOString()}>{shortDate.format(date)}</time>}
          </div>
          {totalQuantity > 0 && <span className="shrink-0 rounded-full border border-[var(--shop-border)] bg-[var(--shop-surface)] px-2.5 py-1 text-xs font-semibold tabular-nums">
            Qty {totalQuantity}
          </span>}
        </div>
        <div className="account-order-line">
          <ModelThumbnail item={first} />
          <div className="min-w-0 flex-1">
            <h3 className="shop-line-name" title={first ? itemName(first) : undefined}>
              {order.orderKind === 'garage_shipment' ? 'Combined Garage shipment'
                : order.orderKind === 'preorder_balance' ? 'Pre-order balance payment' : first ? itemName(first) : 'Order'}
            </h3>
            {items.length > 1 && <p className="text-xs text-[var(--shop-muted)]">+{items.length - 1} more {items.length === 2 ? 'model' : 'models'}</p>}
          </div>
          {total != null && <strong className="account-order-line__total tabular-nums">{money.format(total)}</strong>}
        </div>
        {pendingBalance > 0 && <p className="rounded-lg bg-[#f6f4ef] px-3 py-2 text-[var(--shop-muted)]">
          <strong className="text-[var(--shop-text)]">{money.format(pendingBalance)} remaining.</strong>{' '}
          {canPayBalance ? 'Pay the balance for models that have arrived.' : 'Payable when the model arrives.'}
        </p>}
        {sourceReferences.length > 0 && <p className="text-xs text-[var(--shop-muted)] [overflow-wrap:anywhere]">Includes orders {sourceReferences.join(', ')}</p>}
        {(order.customerMessage || order.rejectionReason) && <p className="whitespace-pre-line rounded-lg bg-[var(--shop-surface)] p-2 text-sm [overflow-wrap:anywhere]">
          <strong>From GarageKings</strong> {order.rejectionReason || order.customerMessage}
        </p>}
        {!preview && (canPay || canPayBalance || parcels.length > 0 || canRequestShipment) && <div className="flex flex-wrap items-center gap-2 border-t border-[var(--shop-border)] pt-3">
          {canPay && <Link to={`/checkout?order=${encodeURIComponent(order.id)}`} className="shop-primary">
            {order.status === 'payment_rejected' ? 'Replace screenshot' : 'Upload proof'}
          </Link>}
          {canPay && order.status === 'payment_pending' && <CancelUnpaidOrder order={order} />}
          {!canPay && canPayBalance && <button type="button" className="shop-primary" disabled={Boolean(paying)} onClick={() => payBalance(order)}>
            {paying === order.id ? 'Starting checkout…' : `Pay balance · ${money.format(order.payableBalance)}`}
          </button>}
          {!canPay && !canPayBalance && directTracking && <a className="shop-primary" href={directTracking} target="_blank" rel="noopener noreferrer">Track package<span className="sr-only"> (opens in a new tab)</span></a>}
          {!canPay && !canPayBalance && !directTracking && parcels.length > 0 && <details className="w-full">
            <summary className="shop-secondary inline-flex cursor-pointer list-none [&::-webkit-details-marker]:hidden">{parcels.length === 1 ? 'Tracking details' : 'Track packages'}</summary>
            <ShipmentTracking order={order} />
          </details>}
          {canRequestShipment && <Link to="/account#my-garage" className="shop-primary">Request shipping</Link>}
        </div>}
        {!preview && order.paymentExpired && <ReportLatePayment orderId={order.id} />}
        <details className="group">
          <summary className="shop-back flex w-full cursor-pointer list-none justify-between border-t border-[var(--shop-border)] [&::-webkit-details-marker]:hidden">
            Order details <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180 motion-safe:transition-transform" />
          </summary>
          <div className="space-y-3 pt-2 [overflow-wrap:anywhere]">
            <p className="text-[var(--shop-muted)]">Order {reference}</p>
            {order.id?.startsWith?.('history-') && reference !== order.receiptId && <p>Receipt {order.receiptId}</p>}
            <ul className="divide-y divide-white/10">
              {items.map((item, index) => <li key={item.id || `${item.productId}-${index}`} className="flex items-center gap-3 py-2">
                <ModelThumbnail item={item} />
                <div className="min-w-0 flex-1">
                  {item.productId || item.product_id ? <Link className="hover:underline" to={`/product/${encodeURIComponent(item.productId || item.product_id)}`}>{itemName(item)}</Link> : itemName(item)}
                  <p className="text-xs text-[var(--shop-muted)]">Qty {itemQuantity(item)}</p>
                  {lineStates[index] && <p className="text-xs text-[var(--shop-muted)]">
                    {fulfillmentLabels[lineStates[index]]}
                    {lineShipments[index]?.orderNumber && ` · Shipment ${lineShipments[index].orderNumber}`}
                  </p>}
                </div>
              </li>)}
            </ul>
            {order.fulfillmentMode && <p>{order.fulfillmentMode === 'ship_now' ? 'Ship now' : 'Hold in My Garage'}</p>}
            {order.shippingAddress && <p className="text-[var(--shop-muted)]">{[order.shippingRecipient, order.shippingAddress, order.shippingPhone].filter(Boolean).join(' · ')}</p>}
            {directTracking && <ShipmentTracking order={order} />}
            {!preview && hasReceipt && <Link to={`/account/orders/${encodeURIComponent(order.id)}/receipt`} className="shop-secondary">
              <Download size={16} aria-hidden="true" /> View receipt
            </Link>}
            {Number.isFinite(Date.parse(order.deliveredAt)) && <p>Delivered {shortDate.format(Date.parse(order.deliveredAt))}</p>}
            {order.coupon?.code && <p>{order.coupon.scope === 'shipping' ? 'Shipping coupon' : 'Coupon'} {order.coupon.code} · {money.format(order.coupon.discount)} off</p>}
            {order.orderKind === 'preorder_balance' && references.has(order.purchaseOrderId) && <p>Pre-order {references.get(order.purchaseOrderId)}</p>}
          </div>
        </details>
      </article>;
    })}
    {totalPages > 1 && <nav aria-label="Order history pages" className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} className="shop-field px-3 disabled:opacity-50">Previous</button>
      <span>Page {currentPage} of {totalPages}</span>
      <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)} className="shop-field px-3 disabled:opacity-50">Next</button>
    </nav>}
  </section>;
}
