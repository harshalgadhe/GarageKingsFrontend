import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2, LockKeyhole } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import PageLoader from '../components/PageLoader'
import PaymentInstructions from '../components/checkout/PaymentInstructions'
import ScreenshotUploader from '../components/checkout/ScreenshotUploader'
import ShippingAddress, { useDeliveryAddress } from '../components/checkout/ShippingAddress'
import CouponEntry from '../components/checkout/CouponEntry'
import ReportLatePayment from '../components/checkout/ReportLatePayment'
import CancelUnpaidOrder from '../components/checkout/CancelUnpaidOrder'
import { getCurrentUser } from '../lib/auth'
import { createOrderFromCart, getCustomerProfile, prepareCheckout, quoteCoupon } from '../lib/db'
import { clearCart } from '../lib/cart'
import { trackProductAnalytics } from '../lib/analytics'

const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`

export default function Checkout() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const orderId = new URLSearchParams(search).get('order')
  const buyNow = useMemo(() => {
    const params = new URLSearchParams(search)
    return params.has('buyNow') ? { productId: params.get('buyNow'), quantity: Number(params.get('quantity')) } : undefined
  }, [search])
  const [cart, setCart] = useState([])
  const [order, setOrder] = useState(null)
  const attempt = useRef(null)
  const checkoutHeading = useRef(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [complete, setComplete] = useState(false)
  const [error, setError] = useState('')
  const [shippingFee, setShippingFee] = useState(null)
  const [fulfillmentMode, setFulfillmentMode] = useState('hold')
  const [savedProfile, setSavedProfile] = useState(undefined)
  const [receiptName, setReceiptName] = useState('')
  const [receiptPhone, setReceiptPhone] = useState('')
  const receiptReady = receiptName.trim().length >= 2 && /^[6-9]\d{9}$/.test(receiptPhone)
  const profileRequested = useRef(false)
  const delivery = useDeliveryAddress(savedProfile)
  useEffect(() => {
    if (profileRequested.current) return
    profileRequested.current = true
    getCustomerProfile().then(profile => { setSavedProfile(profile); setReceiptName(value => value || profile?.fullName || profile?.full_name || getCurrentUser()?.displayName || ''); setReceiptPhone(value => value || (/^[6-9]\d{9}$/.test(profile?.phone || '') ? profile.phone : '')) }).catch(() => setSavedProfile(null))
  }, [fulfillmentMode])
  const [couponCode, setCouponCode] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [couponError, setCouponError] = useState('')
  const canShipNow = shippingFee != null && !cart.some(item => item.isPrebook)
  const shippingTotal = fulfillmentMode === 'ship_now' ? (shippingFee || 0) : 0
  const missingDeposit = cart.some(item => item.isPrebook && !(Number(item.deposit) > 0 && Number(item.deposit) <= Number(item.price)))
  const [now, setNow] = useState(Date.now)
  const paymentDeadline = Date.parse(order?.paymentDueAt)
  const remainingSeconds = Number.isFinite(paymentDeadline) ? Math.max(0, Math.ceil((paymentDeadline - now) / 1000)) : 0
  const paymentExpired = Boolean(order && (order.paymentExpired || (Number.isFinite(paymentDeadline) && remainingSeconds === 0)))

  useEffect(() => {
    if (!order || loading) return
    checkoutHeading.current?.focus()
    checkoutHeading.current?.scrollIntoView({ block: 'start' })
  }, [order, loading, complete])

  useEffect(() => {
    if (!order || complete) return
    const tick = () => setNow(Date.now())
    tick()
    const interval = window.setInterval(tick, 1000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', tick)
    }
  }, [order, complete])

  useEffect(() => {
    if (!getCurrentUser()) { navigate(`/account?returnTo=${encodeURIComponent('/checkout' + search)}`, { replace: true }); return }
    setLoading(true)
    setCart([])
    setOrder(null)
    setComplete(false)
    setError('')
    setCoupon(null)
    setCouponCode('')
    setCouponError('')
    setFulfillmentMode('hold')
    let active = true
    prepareCheckout(buyNow, orderId).then(cartData => {
      if (!active) return
      if (cartData.order) setOrder(cartData.order)
      else if (cartData.items?.length) {
        trackProductAnalytics('begin_checkout', cartData.items)
      }
      setCart(cartData.items || [])
      setShippingFee(cartData.shippingFee ?? null)
    }).catch(err => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [buyNow, orderId, navigate, search])

  const totals = useMemo(() => cart.reduce((value, item) => {
    const quantity = Number(item.quantity || 1)
    const total = Number(item.price || 0) * quantity
    const now = Number((item.isPrebook ? item.deposit : item.price) || 0) * quantity
    const saleSavings = Math.max(0, Math.round(Number(item.originalPrice || 0) * 100) - Math.round(Number(item.price || 0) * 100)) * quantity
    return { total: value.total + total, now: value.now + now, saleSavings: value.saleSavings + saleSavings }
  }, { total: 0, now: 0, saleSavings: 0 }), [cart])
  const saleSavings = totals.saleSavings / 100
  const couponSavings = Number(coupon?.discount || 0)
  const savings = saleSavings + couponSavings

  const submit = async () => {
    if (submitting) return
    if (!receiptReady) { setError('Enter your receipt name and a valid 10-digit mobile number.'); return }
    setSubmitting(true); setError('')
    try {
      const fulfillment = fulfillmentMode === 'ship_now'
        ? { fulfillmentMode, shippingAddress: delivery.address, shippingPhone: delivery.phone, shippingRecipient: delivery.recipient, shippingQuote: shippingFee }
        : { fulfillmentMode }
      const payload = { ...fulfillment, receiptName: receiptName.trim(), receiptPhone, buyNow, amountQuote: totals.now + shippingTotal - (coupon?.discount || 0), ...(coupon ? { couponCode: coupon.code, couponQuote: coupon.discount } : {}) }
      const signature = JSON.stringify([payload, cart.map(item => [item.productId || item.id, item.quantity])])
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID?.() }
      }
      const created = await createOrderFromCart({ ...payload, checkoutKey: attempt.current.key })
      setOrder(created)
      if (!buyNow) clearCart()
    }
    catch (err) { setError(err.message || 'Checkout could not be submitted.') }
    finally { setSubmitting(false) }
  }

  const applyCoupon = async () => {
    setCouponBusy(true)
    setCouponError('')
    try { setCoupon(await quoteCoupon(couponCode, { fulfillmentMode, buyNow })) }
    catch (err) { setCoupon(null); setCouponError(err.message) }
    finally { setCouponBusy(false) }
  }

  return <div className="shop-page shop-floor shop-warm flex min-h-[100svh] flex-col pt-16">
    <Navigation shopFloor />
    <main className="shop-wrap min-w-0 flex-1 pb-10">
      <Link to={order || orderId ? '/account#website-orders' : buyNow?.productId ? `/product/${encodeURIComponent(buyNow.productId)}` : '/cart'} className="shop-back mb-3"><ArrowLeft size={16} aria-hidden="true" /> {order || orderId ? 'Back to My Orders' : buyNow?.productId ? 'Back to model' : 'Back to cart'}</Link>
      <div className={!order && !loading ? 'shop-order-grid' : 'min-w-0'}>
        <section className="min-w-0">
          <h1 ref={checkoutHeading} tabIndex={-1} className="shop-heading scroll-mt-20">
            {complete ? 'Order submitted' : paymentExpired ? 'Payment window expired' : order?.status === 'payment_rejected' ? 'Replace payment screenshot' : order ? 'Pay by UPI' : 'Checkout'}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--shop-muted)]">{paymentExpired && !complete
            ? 'Already paid? Report the original transfer below before paying again. Stock may have been released while the order was unpaid.'
            : order?.status === 'payment_rejected'
            ? order.rejectionReason || 'Upload a clearer screenshot of your original payment.'
            : order?.orderKind === 'garage_shipment'
            ? 'Pay the delivery charge to ship your selected Garage models together.'
            : order?.orderKind === 'preorder_balance' ? 'Pay the remaining balance for the pre-order models that have arrived. Your deposit has already been deducted.'
            : order ? 'Pay the amount below, then upload your screenshot for verification.'
              : 'Review your models, choose delivery, and pay by UPI.'}</p>
          {order?.paymentUpiId === 'garagekings-test@local' && <p role="status" className="mt-4 rounded-xl border border-amber-400/30 p-3 text-sm text-amber-900">Local test checkout. This recipient is for testing the QR and screenshot workflow. Do not send money.</p>}
          {import.meta.env.VITE_WIFI_PREVIEW === 'true' && order?.paymentUpiId && order.paymentUpiId !== 'garagekings-test@local' && (
            <p role="status" className="mt-4 rounded-xl border border-amber-400/30 p-3 text-sm text-amber-900">
              Wi-Fi preview using a real UPI ID. Check the recipient and amount in the app without sending money.
            </p>
          )}
          {order && !complete && !paymentExpired && Number.isFinite(paymentDeadline) && <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--shop-muted)]">
            {order.orderNumber && <span className="[overflow-wrap:anywhere]">Order {order.orderNumber}</span>}
            <p className="rounded-lg border border-amber-400/25 px-3 py-2">Time to upload proof <span className="ml-1 font-semibold tabular-nums text-[var(--shop-text)]">{Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')}</span></p>
          </div>}
          {order?.status === 'payment_pending' && !complete && !paymentExpired && (
            <CancelUnpaidOrder order={order} className="mt-3" />
          )}
          {error && <div role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[.06] p-4 text-sm text-red-800">{error}</div>}
          {loading ? <PageLoader label="Loading checkout…" /> : complete ? <div className="mt-8 rounded-3xl border border-emerald-400/20 bg-emerald-400/[.05] p-8"><CheckCircle2 className="text-emerald-800" /><h2 className="mt-4 text-2xl font-semibold">Payment sent for review</h2><p className="mt-2 text-sm text-[var(--shop-muted)]">Order {order?.orderNumber} is now in your order history. We’ll update the status after verifying payment.</p><button onClick={() => navigate('/account')} className="mt-6 rounded-full bg-white px-6 py-3 text-xs font-bold text-black">View account</button></div> : paymentExpired ? (
            <section className="shop-panel mt-5 max-w-xl space-y-3 p-4" aria-label="Report a payment for this order">
              <p className="text-sm font-semibold">Order {order.orderNumber}</p>
              <ReportLatePayment key={order.id} orderId={order.id} initiallyOpen />
              <Link to="/account#website-orders" className="shop-secondary">View My Orders</Link>
            </section>
          ) : order ? (
            <div className="shop-stage-enter mt-5 grid max-w-4xl items-start gap-4 sm:grid-cols-2">
              {order.status !== 'payment_rejected' && <PaymentInstructions upiId={order.paymentUpiId} price={order.amountDue} orderNumber={order.orderNumber} />}
              <section className="shop-panel p-4 sm:p-5" aria-labelledby="proof-heading">
                <h2 id="proof-heading" className="text-lg font-semibold">{order.status === 'payment_rejected' ? 'Original payment proof' : '2. Upload payment proof'}</h2>
                <p className="mb-4 mt-1 text-sm text-[var(--shop-muted)]">{order.status === 'payment_rejected' ? 'Choose a screenshot that shows the original transfer details.' : 'Choose the screenshot from your UPI app after paying.'}</p>
                <ScreenshotUploader orderId={order.id} endpoint="payment-proof" onUploadSuccess={() => setComplete(true)} />
                <details className="mt-4 border-t border-[var(--shop-border)] pt-3 text-sm">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">Already paid but running out of time?</summary>
                  <p className="text-[var(--shop-muted)]">Upload the original screenshot if the timer is still running. If it expires, you can report the same transfer here with your payment screenshot. Please don’t pay again.</p>
                </details>
              </section>
            </div>
          ) : (
            <div className="shop-panel shop-line-list mt-5">
              {cart.map(item => (
                <article key={item.productId} className="shop-panel grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 p-3 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:p-4">
                  <div className="aspect-square overflow-hidden rounded-lg bg-[#f1f0ee]">
                    <img src={item.image || '/brand-mark.webp'} alt="" loading="lazy" className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <Link to={`/product/${encodeURIComponent(item.productId)}`} title={item.name} className="shop-line-name hover:underline">{item.name}</Link>
                    <p className="mt-1 text-xs text-[var(--shop-muted)]">Qty {item.quantity}{item.isPrebook ? ' · Pre-order' : ''}</p>
                  </div>
                  <strong className="whitespace-nowrap text-sm tabular-nums">{money(((item.isPrebook ? item.deposit : item.price) || 0) * item.quantity)}</strong>
                </article>
              ))}
            </div>
          )}
        </section>
        {!order && !orderId && !complete && !loading && (
          <aside className="shop-panel shop-order-summary space-y-5 p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Order summary</h2>
            {cart.length > 0 && <fieldset data-order-tour="delivery" disabled={couponBusy || submitting} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold">Delivery choice</legend>
              <label className="shop-choice flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[var(--shop-border)] p-3 text-sm">
                <input type="radio" name="fulfillment" checked={fulfillmentMode === 'hold'} onChange={() => {
                  setFulfillmentMode('hold')
                  if (coupon?.scope === 'shipping') setCoupon(null)
                }} />
                <span>Hold in My Garage <span className="block text-xs text-[var(--shop-muted)]">
                  Pay any pre-order balance after arrival. Combine ready models into one delivery{shippingFee != null ? ` for ${money(shippingFee)}` : ''}.
                </span></span>
              </label>
              <label className="shop-choice flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[var(--shop-border)] p-3 text-sm">
                <input type="radio" name="fulfillment" disabled={!canShipNow} checked={fulfillmentMode === 'ship_now'} onChange={() => setFulfillmentMode('ship_now')} />
                <span>Ship now {shippingFee != null && `· ${money(shippingFee)}`}
                  {!canShipNow && <span className="block text-xs text-[var(--shop-muted)]">{cart.some(item => item.isPrebook) ? 'Pre-orders ship after arrival.' : 'Delivery is currently unavailable.'}</span>}
                </span>
              </label>
            </fieldset>}
            {cart.length > 0 && <fieldset className="space-y-3 rounded-xl border border-[var(--shop-border)] p-4" disabled={submitting}>
              <legend className="px-1 font-semibold">Receipt details</legend>
              <label className="block text-sm">Full name<input required autoComplete="name" value={receiptName} maxLength={100} onChange={event => setReceiptName(event.target.value)} className="shop-field mt-1 w-full px-3" /></label>
              <label className="block text-sm">Mobile number<input required type="tel" inputMode="tel" autoComplete="tel-national" value={receiptPhone} onChange={event => setReceiptPhone(event.target.value.replace(/\D/g, '').replace(/^(?:0091|91)(?=\d{10}$)/, '').slice(0, 10))} className="shop-field mt-1 w-full px-3" /></label>
              <p className="text-xs text-[var(--shop-muted)]">These details appear on your receipt. Your signed-in email is used for order updates.</p>
            </fieldset>}
            {cart.length > 0 && <CouponEntry code={couponCode} coupon={coupon} busy={couponBusy} error={couponError} disabled={submitting}
              onCode={value => { setCouponCode(value); setCoupon(null); setCouponError(''); }} onApply={applyCoupon} />}
            {cart.length > 0 && fulfillmentMode === 'ship_now' && <ShippingAddress delivery={delivery} loading={savedProfile === undefined} disabled={submitting}
              onSaved={deliveryAddresses => setSavedProfile(previous => ({ ...previous, deliveryAddresses }))} />}
            <dl className="space-y-3 border-y border-[var(--shop-border)] py-4 text-sm">
              {saleSavings > 0 && <>
                <div className="flex justify-between gap-2"><dt>Original model total</dt><dd>{money(totals.total + saleSavings)}</dd></div>
                <div className="flex justify-between gap-2 text-emerald-800"><dt>Sale discount</dt><dd>−{money(saleSavings)}</dd></div>
              </>}
              <div className="flex justify-between gap-2"><dt>Model total</dt><dd>{money(totals.total)}</dd></div>
              <div className="flex justify-between gap-2"><dt>Shipping today</dt><dd>{fulfillmentMode === 'hold' ? 'Pay later' : money(shippingTotal)}</dd></div>
              {totals.total > totals.now && <div className="flex justify-between gap-2"><dt>Balance after arrival</dt><dd>{money(totals.total - totals.now)}</dd></div>}
              {coupon && <div className="flex justify-between gap-2 text-emerald-800"><dt>{coupon.scope === 'shipping' ? 'Shipping discount' : 'Product discount'} · {coupon.code}</dt><dd>−{money(coupon.discount)}</dd></div>}
              {savings > 0 && <div className="flex justify-between gap-2 font-semibold text-emerald-800"><dt>Total savings</dt><dd>{money(savings)}</dd></div>}
              <div className="flex justify-between gap-2 text-base font-semibold"><dt>Pay now</dt><dd>{money(totals.now + shippingTotal - (coupon?.discount || 0))}</dd></div>
            </dl>
            <p className="flex gap-2 text-xs leading-5 text-[var(--shop-muted)]"><LockKeyhole size={14} className="mt-0.5 shrink-0" /> After submitting, you have 3 minutes to upload payment proof.</p>
            {missingDeposit && <p role="alert" className="text-sm text-red-800">A pre-order deposit needs to be set. Contact us before paying.</p>}
            <button onClick={submit} disabled={submitting || couponBusy || !cart.length || missingDeposit || (fulfillmentMode === 'ship_now' && !delivery.ready)}
              className="shop-purchase min-h-12 w-full rounded-xl px-5 text-sm font-semibold">
              {submitting ? 'Submitting…' : 'Submit order'}
            </button>
          </aside>
        )}
      </div>
    </main>
    <Footer />
  </div>
}
