import { useState } from 'react'
export default function PaymentVerification({ amount, disabled, onApprove, onReject, onRefund, late = false, refundOnly = false }) {
  const [reference, setReference] = useState('')
  const [received, setReceived] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [customerMessage, setCustomerMessage] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [refundReference, setRefundReference] = useState('')
  const verified = (!reference.trim() || /^[a-z0-9]{6,40}$/i.test(reference.trim())) && Number(amount) > 0 && received && Math.round(Number(received) * 100) === Math.round(Number(amount) * 100)
  const details = { paymentReference: reference.trim(), receivedAmount: Number(received), reviewNote, customerMessage }
  return <div className="space-y-3 rounded-xl border border-[var(--shop-border)] p-3">
    <p className="text-xs text-[var(--shop-muted)]">Check the bank credit before approving. Expected: ₹{Number(amount).toLocaleString('en-IN')}.</p>
    <label className="block text-xs text-[var(--shop-muted)]">Bank transaction reference (optional)<input value={reference} onChange={e => setReference(e.target.value)} maxLength={40} autoComplete="off" className="mt-1 w-full rounded border border-[var(--shop-border)] bg-black p-2 text-white" /></label>
    <label className="block text-xs text-[var(--shop-muted)]">Amount received (₹)<input type="number" min="0.01" step="0.01" value={received} onChange={e => setReceived(e.target.value)} className="mt-1 w-full rounded border border-[var(--shop-border)] bg-black p-2 text-white" /></label>
    <label className="block text-xs text-[var(--shop-muted)]">Internal review note (optional)
      <textarea value={reviewNote} onChange={event => setReviewNote(event.target.value)} rows={2} maxLength={500}
        placeholder="Only visible to staff" className="shop-field mt-1 w-full px-3 py-2" />
    </label>
    <label className="block text-xs text-[var(--shop-muted)]">Approval message shown to customer (optional)
      <textarea value={customerMessage} onChange={event => setCustomerMessage(event.target.value)} rows={2} maxLength={500}
        className="shop-field mt-1 w-full px-3 py-2" />
    </label>
    {(!late || !refundOnly) && <button type="button" disabled={disabled || !verified} onClick={() => onApprove(details)} className="shop-primary">
      {late ? 'Verify and reconcile order' : 'Confirm bank payment'}
    </button>}
    {late && <details>
      <summary className="cursor-pointer py-2 font-semibold">Record a completed refund</summary>
      <p className="mb-2 text-xs text-[var(--shop-muted)]">Verify the incoming transfer and send the refund through your bank before recording it here.</p>
      <label className="block text-sm">Refund bank reference
        <input value={refundReference} onChange={event => setRefundReference(event.target.value)} maxLength={40} className="shop-field mt-1 w-full px-3" />
      </label>
      <button type="button" disabled={disabled || !verified || !/^[a-z0-9]{6,40}$/i.test(refundReference.trim())}
        onClick={() => onRefund({ ...details, refundReference: refundReference.trim() })} className="shop-secondary mt-2">Record refund</button>
    </details>}
    <details>
      <summary className="cursor-pointer py-2 text-sm text-red-800">Reject proof</summary>
      <label className="block text-xs text-[var(--shop-muted)]">Reason shown to customer
        <textarea value={rejectionReason} onChange={event => setRejectionReason(event.target.value)} rows={2} maxLength={500}
          className="shop-field mt-1 w-full px-3 py-2" />
      </label>
      <button type="button" disabled={disabled || !rejectionReason.trim()} onClick={() => onReject({ rejectionReason, reviewNote })}
        className="min-h-11 rounded-lg px-3 text-sm text-red-800 disabled:opacity-40">Send rejection</button>
    </details>
  </div>
}
