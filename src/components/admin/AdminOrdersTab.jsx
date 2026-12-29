import OrderHistory from '../account/OrderHistory';
import { archivedOrderCards } from '../../lib/archivedOrderCards';
import PaymentTotals from './PaymentTotals';
import PaymentReminder from './PaymentReminder';
import React, { useState } from 'react';
import PaymentVerification from './PaymentVerification';
import { Search } from 'lucide-react';
import Pagination from './Pagination';
import ModelThumbnail from '../account/ModelThumbnail';
import ReceiptBody from '../common/ReceiptBody';
import { archiveRequest, getReceiptDetails } from '../../lib/db';
import { formatReceiptDate } from '../../lib/receiptDates';
import { courierTrackingPage } from '../../lib/tracking';

const statusBadgeClasses = {
  payment_review: 'border-amber-400/30 text-amber-800',
  approved: 'border-emerald-400/30 text-emerald-800',
  payment_rejected: 'border-red-400/30 text-red-800',
};
const websiteStatuses = {
  payment_pending: 'Awaiting screenshot',
  awaiting_review: 'Awaiting review (all)',
  payment_review: 'Ready for review',
  late_payment_review: 'Late payment report',
  payment_refunded: 'Refund recorded',
  overdue_review: 'Overdue reviews',
  payment_rejected: 'Awaiting replacement',
  approved: 'Payment approved',
  cancelled: 'Cancelled',
  payment_timeout: 'Payment expired',
};
const orderFilters = ['all', 'awaiting_review', 'payment_pending', 'approved', 'fulfillment', 'cancelled', 'payment_timeout'];
const shippingStatuses = { packing: 'Preparing to ship', shipped: 'Shipped', delivered: 'Delivered' };

function ProofPreview({ url }) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-2 text-sm text-[#805d23]">Preview screenshot</summary>
    {open && <img src={url} alt="Customer payment screenshot" className="max-h-96 max-w-full rounded-lg bg-black object-contain" />}
  </details>;
}

function ReceiptPreview({ id }) {
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  async function open(event) {
    if (!event.currentTarget.open || receipt || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const data = await getReceiptDetails(id);
      if (data) setReceipt({ ...data, dateString: formatReceiptDate(data.receiptDate) });
      else setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  return <details onToggle={open} className="rounded-xl border border-[var(--shop-border)] px-3 text-sm">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Preview receipt</summary>
    {loading && <p role="status" className="pb-3">Loading receipt…</p>}
    {failed && <p role="alert" className="pb-3 text-red-800">Receipt could not be loaded. Close and reopen the preview to retry.</p>}
    {receipt && <div className="mb-3 overflow-hidden rounded-lg"><ReceiptBody r={receipt} /></div>}
  </details>;
}

const emptyParcel = { courierPartner: '', trackingNumber: '', trackingUrl: '', shippingCost: '' };
const shippingMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

function DispatchForm({ disabled, onDispatch }) {
  const [parcels, setParcels] = useState([emptyParcel]);
  function update(index, field, value) {
    setParcels(current => current.map((parcel, i) => i === index ? { ...parcel, [field]: value } : parcel));
  }
  return <details>
    <summary className="cursor-pointer py-2 font-semibold text-[#805d23]">Add tracking and dispatch</summary>
    <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      onDispatch({ parcels: parcels.map(parcel => ({
        ...parcel, shippingCost: Number(parcel.shippingCost),
        trackingUrl: parcel.trackingUrl.trim() || courierTrackingPage(parcel.courierPartner),
      })) });
    }}>
      {parcels.map((parcel, index) => <fieldset key={index} className="grid min-w-0 gap-3 rounded-xl border border-[var(--shop-border)] p-3 sm:grid-cols-2">
        <legend className="px-2">Parcel {index + 1}</legend>
        <label>Courier
          <input required maxLength={80} value={parcel.courierPartner} placeholder="e.g. Delhivery or DTDC" onChange={event => update(index, 'courierPartner', event.target.value)} className="shop-field mt-1 w-full px-3" />
        </label>
        <label>Tracking number
          <input required minLength={3} maxLength={80} value={parcel.trackingNumber} onChange={event => update(index, 'trackingNumber', event.target.value)} className="shop-field mt-1 w-full px-3" />
        </label>
        <label>Tracking page (optional)
          <input type="url" value={parcel.trackingUrl} placeholder={courierTrackingPage(parcel.courierPartner) || 'https://…'} onChange={event => update(index, 'trackingUrl', event.target.value)} className="shop-field mt-1 w-full px-3" />
        </label>
        <label>Actual shipping cost (₹)
          <input required type="number" inputMode="decimal" min="0" max="999999.99" step="0.01" value={parcel.shippingCost} onChange={event => update(index, 'shippingCost', event.target.value)} className="shop-field mt-1 w-full px-3" />
        </label>
        {parcels.length > 1 && <button type="button" className="justify-self-start py-2 text-red-800" onClick={() => setParcels(current => current.filter((_, i) => i !== index))}>Remove parcel {index + 1}</button>}
      </fieldset>)}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled || parcels.length >= 10} onClick={() => setParcels(current => [...current, emptyParcel])} className="shop-field px-3 disabled:opacity-50">Add parcel</button>
        <button type="submit" disabled={disabled} className="shop-field px-3 disabled:opacity-50">Mark dispatched</button>
      </div>
    </form>
  </details>;
}

export default function AdminOrdersTab({
  groupedOrders,
  ordersLoading,
  ordersError,
  ordersPage,
  ordersTotalPages,
  ordersTotal,
  ordersShippingExpenses,
  setOrdersPage,
  orderSearchQuery,
  setOrderSearchQuery,
  orderFilter,
  setOrderFilter,
  orderSource,
  setOrderSource,
  setActiveScreenshotOrder,
  handleConfirmOrder,
  handleCancelOrder,
  setShippingModalOrder,
  setShippingForm,
  setCollectRemainingOrder,
  setReceiptOrderId,
  API_BASE_URL,
  fetchOrders,
  loadAllData
}) {
  const [previewEmail, setPreviewEmail] = useState('');
  const [previewOrders, setPreviewOrders] = useState(null);
  const [previewError, setPreviewError] = useState('');
  React.useEffect(() => {
    if (!previewEmail) return;
    const controller = new AbortController();
    async function loadPreview() {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/customer-orders-preview?email=${encodeURIComponent(previewEmail)}`, { credentials: 'include', signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 404 ? 'No linked customer account found.' : 'Could not load the customer preview.');
        const { orders, receipts } = await response.json();
        if (!controller.signal.aborted) setPreviewOrders([...orders.map(order =>
          ['payment_pending', 'payment_rejected'].includes(order.status) && Date.parse(order.paymentDueAt) <= Date.now()
            ? { ...order, paymentExpired: true } : order), ...archivedOrderCards(receipts)]);
      } catch (error) {
        if (!controller.signal.aborted) setPreviewError(error.message);
      }
    }
    loadPreview();
    return () => controller.abort();
  }, [previewEmail, API_BASE_URL]);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState('');
  async function reviewPayment(order, paymentDecision, details) {
    setReviewError('');
    setReviewing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${order.id}`, {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(paymentDecision ? { paymentDecision } : {}), ...details }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Payment review failed.');
      }
      await fetchOrders(ordersPage, orderSearchQuery, orderFilter);
    } catch (error) {
      setReviewError(error.message);
    } finally {
      setReviewing(false);
    }
  }
  if (previewEmail) return <section className="space-y-4">
    <button className="shop-secondary" onClick={() => setPreviewEmail('')}>Back to admin orders</button>
    <p>Read-only customer preview &middot; {previewEmail}</p>
    {previewError ? <p role="alert">{previewError}</p> : previewOrders ? <OrderHistory orders={previewOrders} preview /> : <p role="status">Loading My Orders...</p>}
  </section>;
  return (
    <div className="space-y-6">
      {reviewError && <p role="alert" className="text-sm text-red-800">{reviewError}</p>}
      {/* ── PENDING APPROVALS BANNER ────────── */}
      {!ordersLoading && !ordersError && groupedOrders.some(o => o.status === 'Verification Pending') && (
        <div className="bg-amber-500/5 border border-amber-500/30 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
              {groupedOrders.filter(o => o.status === 'Verification Pending').length} Payment{groupedOrders.filter(o => o.status === 'Verification Pending').length > 1 ? 's' : ''} Awaiting Your Approval
            </span>
          </div>
          <div className="space-y-2">
            {groupedOrders.filter(o => o.status === 'Verification Pending').map(order => (
              <div key={order.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-amber-500/5 border border-amber-500/15 rounded-xl px-4 py-3">
                <div className="text-xs">
                  <span className="font-mono font-black text-white text-[11px]">ORDER {order.id.slice(0, 8)}</span>
                  <span className="text-amber-300/70 mx-2">·</span>
                  <span className="text-[var(--shop-muted)]">
                    {order.items.map(item => `${item.productBrand} ${item.productName}${item.qty > 1 ? ` (x${item.qty})` : ''}`).join(', ')}
                  </span>
                  <span className="text-amber-300/70 mx-2">·</span>
                  <span className="font-mono text-gk-orange font-bold">₹{Number(order.totalPrice).toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-[var(--shop-muted)] block mt-0.5">{order.customerName} · {order.customerEmail}</span>
                </div>
                {order.screenshotUrl ? (
                  <button
                    onClick={() => setActiveScreenshotOrder({
                      url: `${API_BASE_URL}/admin/orders/${order.id}/screenshot`,
                      orderId: order.id,
                      status: order.status,
                      orderRef: `ORDER ${order.id.slice(0, 8)}: ${order.items.map(item => `${item.productBrand} ${item.productName}${item.qty > 1 ? ` (x${item.qty})` : ''}`).join(', ')}`
                    })}
                    className="flex-shrink-0 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    View Receipt & Approve →
                  </button>
                ) : (
                  <button
                    onClick={() => handleConfirmOrder(order.id)}
                    className="flex-shrink-0 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Approve Payment →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ORDERS FILTER & SEARCH HEADER ────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-4">
        <label className="block w-full text-sm sm:w-auto">
          Order source
          <select value={orderSource} disabled={reviewing}
            onChange={event => { setOrderSource(event.target.value); setOrdersPage(1); }} className="shop-field mt-1 block w-full px-3">
            <option value="online">Online orders</option>
            <option value="legacy">Legacy orders</option>
            <option value="combined">All sources</option>
          </select>
        </label>
        {/* Status Filter Tabs */}
        <label className="block w-full text-sm sm:w-auto">
          Order status
          <select aria-label="Order status" disabled={reviewing} value={orderFilter}
            onChange={event => { setOrderFilter(event.target.value); setOrdersPage(1); }} className="shop-field mt-1 block w-full px-3 sm:min-w-52">
            {orderFilters.map(status => <option key={status} value={status}>{status === 'all' ? 'All except expired' : status === 'fulfillment' ? 'Preparing, shipped or delivered' : websiteStatuses[status] || shippingStatuses[status] || status}</option>)}
          </select>
        </label>

        {/* Search */}
        <div className="flex items-center gap-2 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-xl px-3 py-1.5 w-full sm:w-64">
          <Search size={12} className="text-[var(--shop-muted)]" />
          <input
            type="text"
            aria-label="Search orders by customer, order or model"
            placeholder="Customer, order or model"
            disabled={reviewing}
            value={orderSearchQuery}
            onChange={e => setOrderSearchQuery(e.target.value)}
            className="bg-transparent border-none text-xs text-white placeholder:text-[#555] focus:outline-none w-full"
          />
        </div>
      </div>

      {/* ── ORDERS LIST ────────── */}
      <div className="space-y-4">
        {ordersLoading ? (
          <div role="status" className="py-12 text-center text-sm text-[var(--shop-muted)]">Loading orders…</div>
        ) : ordersError ? (
          <div className="space-y-3 py-12 text-center">
            <p role="alert" className="text-sm text-red-800">{ordersError}</p>
            <button type="button" className="shop-secondary" onClick={() => fetchOrders(ordersPage, orderSearchQuery, orderFilter)}>Retry</button>
          </div>
        ) : groupedOrders.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-500 font-mono">No orders found.</div>
        ) : (
          groupedOrders.map(order => (
            <div key={order.id} className="bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-3 space-y-1 hover:border-[var(--shop-border)] transition-colors">
              {/* Order Card Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-[var(--shop-text)] text-xs">{order.orderNumber || `ORDER ${order.id.slice(0, 8)}`}</span>
                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded border ${statusBadgeClasses[order.status] || 'border-[var(--shop-border)] text-[var(--shop-muted)]'}`}>
                      {order.status === 'cancelled' && order.cancellationReason === 'payment_timeout' ? 'Payment expired' : order.paymentStatus === 'not_required' ? 'No payment required' : websiteStatuses[order.status] || order.status}
                    </span>
                    {order.reviewOverdue && <span className="text-xs font-semibold text-red-800">Review overdue</span>}
                    {(order.bookingType === 'pre_order' || order.items.some(item => item.isPrebook)) && (
                      <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded bg-gk-orange/10 text-gk-orange border border-gk-orange/30">
                        PO (Pre-Order)
                      </span>
                    )}
                  </div>
                  {(order.customerName || order.customerEmail) && <p className="mt-1 text-xs text-[var(--shop-muted)] [overflow-wrap:anywhere]">
                    {[order.customerName, order.customerEmail].filter(Boolean).join(' · ')}
                  </p>}
                  <p className="mt-1 line-clamp-1 text-xs [overflow-wrap:anywhere]">{order.items[0]?.productName} {order.items.length>1 && ' + '+(order.items.length-1)+' more'}</p>
                  {order.historical && <p className="text-xs">Legacy � {order.fulfillmentStatus==='delivered'?'Delivered':order.fulfillmentStatus==='waiting'?'Waiting for arrival':'Paid'} � Receipt {order.originalReceipt}</p>}
                  {order.historyWarning && <p role="status">{order.historyWarning}</p>}
                  {order.orderKind === 'garage_shipment' && <p className="text-xs text-[var(--shop-muted)]">Combined Garage shipment</p>}
                  {order.orderKind === 'preorder_balance' && <p className="text-xs text-[var(--shop-muted)]">Pre-order balance payment</p>}
                  <div className="text-[10px] text-[var(--shop-muted)] font-mono mt-0.5">
                    {order.historical ? 'Ordered ' : 'Placed: '}{order.historical ? new Date(order.createdAt).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}) : new Date(order.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
                  </div>
                </div>

                <div className="w-full sm:w-56 sm:shrink-0"><PaymentTotals record={order} /></div>
              </div>

              <details className="space-y-3">
                <summary className="cursor-pointer min-h-11 py-3 text-sm font-semibold text-[var(--shop-text)]">{['payment_review','late_payment_review'].includes(order.status)?'Review payment':'More details'}</summary>
                  {order.customerEmail && <button type="button" className="shop-secondary mt-1" onClick={() => {
                    setPreviewOrders(null); setPreviewError(''); setPreviewEmail(order.customerEmail);
                  }}>Preview customer My Orders</button>}
                  {(order.user_id || order.customerId) && <button type="button" disabled={reviewing}
                    onClick={() => setOrderSearchQuery(order.user_id || order.customerId)}
                    className="shop-secondary mt-1">Find this customer’s orders</button>}
              {/* Items List */}
              <div className="space-y-1.5">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex min-w-0 items-center gap-2 text-xs">
                    <ModelThumbnail item={item} />
                    <span className="min-w-0 flex-1 truncate font-medium text-[var(--shop-muted)]"
                      title={`${item.productBrand} ${item.productName}`}>
                      {item.productBrand} {item.productName}
                    </span>
                    <span className="shrink-0 text-[var(--shop-muted)]">×{item.qty}</span>
                    <span className="shrink-0 text-right text-[var(--shop-muted)]"><span className="block text-[10px]">Model total</span>₹{(Number(item.priceAtPurchase) * item.qty).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>

              {order.historical ? <div className="space-y-2">
                <p className="text-sm">Shipping {shippingMoney.format(order.shippingFee)} � Legacy order</p>
                {order.historicalPayments?.map((payment,index) => <p key={payment.receiptNumber}>
                  {index === 0 ? 'Deposit' : 'Final payment'} &middot; {payment.receiptNumber} &middot; {payment.date} &middot; {shippingMoney.format(payment.amount)}
                </p>)}
                <button type="button" className="shop-secondary" onClick={async()=>{
                  if(!window.confirm('Remove '+order.originalReceipt+' from My Orders and dashboard totals? The original receipt will stay in the admin archive.'))return
                  try{
                    await archiveRequest(true,{id:order.archiveKey,confirmed:true,unlink:true})
                    await fetchOrders(ordersPage,orderSearchQuery,orderFilter)
                  }catch(e){window.alert(e.message)}
                }}>Remove legacy order</button></div> : <>
              {/* Shipping & Tracking details if available */}
              {!order.parcels?.length && (order.courierPartner || order.trackingNumber) && (
                <div className="bg-black/30 border border-[var(--shop-border)] rounded-xl p-3 text-[10px] font-mono flex flex-wrap gap-x-6 gap-y-1">
                  <div><span className="text-[var(--shop-muted)]">COURIER:</span> {order.courierPartner}</div>
                  <div><span className="text-[var(--shop-muted)]">TRACKING:</span> {order.trackingNumber}</div>
                  <div><span className="text-[var(--shop-muted)]">SHIPPING COST:</span> ₹{order.shippingCost}</div>
                </div>
              )}

              {order.status === 'payment_pending' && (
                <p className="text-sm text-[var(--shop-muted)]">The customer hasn’t uploaded a payment screenshot yet. Approval will appear here when proof arrives.</p>
              )}
              {order.status === 'payment_rejected' && (
                <p className="text-sm text-amber-800">Waiting for the customer to upload replacement proof.</p>
              )}
              {order.fulfillmentMode === 'ship_now' && (
                <div className="space-y-2 rounded-xl border border-[var(--shop-border)] p-3 text-sm">
                  <p>{order.orderKind === 'garage_shipment' ? 'Combined Garage shipment' : 'Ship now'} · ₹{order.shippingFee} shipping</p>
                  {order.status === 'approved' && <p className="break-words text-[var(--shop-muted)]">{[order.shippingRecipient, order.shippingAddress, order.shippingPhone].filter(Boolean).join(' · ')}</p>}
                  {shippingStatuses[order.fulfillmentStatus] && <p>{shippingStatuses[order.fulfillmentStatus]}</p>}
                  {order.parcels?.map(parcel => <p key={`${parcel.courierPartner}:${parcel.trackingNumber}`} className="[overflow-wrap:anywhere]">{parcel.courierPartner} · {parcel.trackingNumber} · {shippingMoney.format(parcel.shippingCost)}</p>)}
                  {order.actualShippingCost != null && <p>Actual shipping cost {shippingMoney.format(order.actualShippingCost)}</p>}
                  {order.fulfillmentStatus === 'packing' && <DispatchForm disabled={reviewing}
                    onDispatch={details => reviewPayment(order, null, { fulfillmentAction: 'dispatch', ...details })} />}
                  {order.fulfillmentStatus === 'shipped' && <button type="button" className="shop-field px-3"
                    disabled={reviewing} onClick={() => reviewPayment(order, null, { fulfillmentAction: 'deliver' })}>Mark delivered</button>}
                </div>
              )}
              {['payment_review', 'late_payment_review'].includes(order.status) && (
                <div className="space-y-3">
                  <a className="shop-secondary" target="_blank" rel="noreferrer" href={`${API_BASE_URL}/admin/orders/${order.id}/payment-proof`}>View payment screenshot</a>
                  <ProofPreview url={`${API_BASE_URL}/admin/orders/${order.id}/payment-proof`} />
                  {order.status === 'late_payment_review' && <p className="text-sm text-[var(--shop-muted)]">Reported bank reference: {order.reportedPaymentReference || 'Not provided — review the screenshot'}. Inventory was released at expiry.</p>}
                  <PaymentVerification amount={order.amountDue} disabled={reviewing}
                    late={order.status === 'late_payment_review'} refundOnly={Boolean(order.orderKind)}
                    onRefund={details => reviewPayment(order, 'refund', details)}
                    onApprove={details => reviewPayment(order, 'approve', details)}
                    onReject={details => reviewPayment(order, 'reject', details)} />
                </div>
              )}
              <PaymentReminder key={order.id} order={order} />
              {((order.status === 'approved' && order.paymentStatus !== 'not_required') || order.paymentReviews?.length > 0) && (
                <details className="rounded-xl border border-[var(--shop-border)] px-3 text-sm">
                  <summary className="min-h-11 cursor-pointer py-3 font-semibold">Payment record</summary>
                  <dl className="space-y-2 pb-3 [overflow-wrap:anywhere]">
                    {order.paymentReference && <div><dt className="text-[var(--shop-muted)]">Bank transaction reference</dt><dd>{order.paymentReference}</dd></div>}
                    {order.receivedAmount != null && <div><dt className="text-[var(--shop-muted)]">Amount received</dt><dd>₹{Number(order.receivedAmount).toLocaleString('en-IN')}</dd></div>}
                    {order.approvedAt && <div><dt className="text-[var(--shop-muted)]">Approved</dt><dd>{new Date(order.approvedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</dd></div>}
                    {order.reviewedBy && <div><dt className="text-[var(--shop-muted)]">Verified by</dt><dd>{order.reviewedBy}</dd></div>}
                    {order.status === 'approved' && order.paymentProof?.key && <div><dt className="text-[var(--shop-muted)]">Customer proof</dt><dd>
                      <a className="shop-secondary" target="_blank" rel="noreferrer" href={`${API_BASE_URL}/admin/orders/${order.id}/payment-proof`}>View payment screenshot</a>
                      <ProofPreview url={`${API_BASE_URL}/admin/orders/${order.id}/payment-proof`} />
                    </dd></div>}
                  </dl>
                  {order.paymentReviews?.length > 0 && <ol className="space-y-3 border-t border-[var(--shop-border)] py-3 [overflow-wrap:anywhere]">
                    {[...order.paymentReviews].reverse().map((review, index) => <li key={`${review.reviewedAt}-${index}`}>
                      <p className="font-semibold">{review.decision === 'approve' ? 'Approved' : review.decision === 'refund' ? 'Refund recorded' : 'Rejected'}</p>
                      <p className="text-xs text-[var(--shop-muted)]">{review.reviewedBy} · {new Date(review.reviewedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
                      {review.note && <p className="mt-1 whitespace-pre-line">Internal note: {review.note}</p>}
                      {(review.rejectionReason || review.customerMessage) && <p className="mt-1 whitespace-pre-line">Message to customer: {review.rejectionReason || review.customerMessage}</p>}
                    </li>)}
                  </ol>}
                </details>
              )}
              {order.status === 'approved' && order.receiptId && <ReceiptPreview id={order.receiptId} />}
              {/* Order Action Buttons */}
              {['payment_pending', 'payment_rejected', 'payment_review'].includes(order.status) && (
                <button type="button" disabled={reviewing} className="rounded-lg border border-red-400/25 px-3 py-2 text-xs text-red-800" onClick={() => {
                  if (window.confirm('Cancel this order and release its stock? Check whether the customer has already paid first.')) reviewPayment(order, 'cancel');
                }}>Cancel order</button>
              )}
              {!Object.hasOwn(websiteStatuses, order.status) && order.status !== 'Cancelled' && order.status !== 'Delivered' && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--shop-border)]">
                  {order.status === 'Verification Pending' && (
                    <button
                      onClick={() => handleConfirmOrder(order.id)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-black font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Approve Payment
                    </button>
                  )}
                  {/* Pre-order: collect remaining payment */}
                  {order.bookingType === 'pre_order' && Number(order.remainingAmount) > 0 && (
                    <>
                      <button
                        onClick={() => setCollectRemainingOrder({ id: order.id, remainingAmount: order.remainingAmount })}
                        className="bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Collect Remaining ₹{Number(order.remainingAmount).toLocaleString('en-IN')}
                      </button>


                    </>
                  )}
                  {order.status === 'Confirmed' && (
                    <button
                      onClick={() => {
                        setShippingModalOrder(order);
                        setShippingForm({ courierPartner: 'Delhivery', trackingNumber: '', shippingCost: 0, packagingCost: 0, dispatchDate: new Date().toISOString().split('T')[0] });
                      }}
                      className="bg-blue-500 hover:bg-blue-600 text-black font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Dispatch Shipment
                    </button>
                  )}
                  {order.status === 'Shipped' && (
                    <button
                      onClick={async () => {
                        if (!confirm('Mark order as delivered?')) return;
                        const res = await fetch(`${API_BASE_URL}/admin/orders/${order.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          credentials: 'include',
                          body: JSON.stringify({ status: 'Delivered' })
                        });
                        if (res.ok) await loadAllData();
                      }}
                      className="bg-purple-500 hover:bg-purple-600 text-white font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Mark Delivered
                    </button>
                  )}
                  <button
                    onClick={() => handleCancelOrder(order.id)}
                    className="bg-red-500/10 hover:bg-red-500/20 text-red-400 font-extrabold text-[10px] px-4 py-2 rounded-lg border border-red-500/20 uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Cancel / Void
                  </button>
                  {/* Generate Receipt button is always visible */}
                  <button
                    onClick={() => setReceiptOrderId(order.id)}
                    className="ml-auto bg-[#f2f2f2] hover:bg-[#f2f2f2] border border-[var(--shop-border)] text-[var(--shop-muted)] hover:text-white font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    🧾 Generate Receipt
                  </button>
                </div>
              )}
              </>}
              </details>
            </div>
          ))
        )}
      </div>
      <p className="text-sm text-[var(--shop-muted)]">Shipping expenses in these results {shippingMoney.format(ordersShippingExpenses || 0)}</p>
      <Pagination
        currentPage={ordersPage}
        totalPages={ordersTotalPages}
        totalItems={ordersTotal}
        pageSize={10}
        onPageChange={setOrdersPage}
      />
    </div>
  );
}
