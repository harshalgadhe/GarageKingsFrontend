import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Map } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { analyticsEnabled, getAnalyticsPreference, subscribeAnalyticsPreference } from '../../lib/analytics'
import { readCart, subscribeCart, writeCart } from '../../lib/cart'
import { isShoppingTourActive, tourActiveKey, tourItemKey, tourProductKey } from '../../lib/shoppingTour'

const dismissedKey = 'gk-shopping-tour-dismissed'
const openModel = { selector: '.shop-grid a.shop-card__media', title: 'Open a model', text: 'Tap a product photo to see its price, availability, and photos. The tour uses your real cart; you can remove its item when you exit.' }
const pickQuantity = { selector: '[data-order-tour="quantity"]', title: 'Choose a quantity', text: 'Use the minus and plus buttons to choose how many you want.' }
const addToCart = { selector: '[data-order-tour="add"]', title: 'Add the model to your cart', text: 'Tap the highlighted button to review your selection in the cart.' }
const checkout = { selector: '[data-order-tour="checkout"]', title: 'Go to checkout', text: 'Review your cart, then tap Proceed to Checkout. Sign in if prompted.' }
const delivery = { selector: '[data-order-tour="delivery"]', title: 'Choose how to receive your models', text: 'Ship eligible models now, or hold them in My Garage. At payment, follow the UPI instructions and upload your screenshot for review.' }
const steps = [openModel, pickQuantity, addToCart, checkout, delivery]

function positionOf(element) {
  const { left, top, right, bottom } = element.getBoundingClientRect()
  return { left, top, right, bottom }
}

function tourViewport() {
  const visual = window.visualViewport
  const top = visual?.offsetTop ?? 0
  const bottom = top + (visual?.height ?? window.innerHeight)
  const header = document.querySelector('header.shop-nav')
  const fixedBars = [...document.querySelectorAll('.gk-mobile-dock, .catalog-cart-dock, .product-purchase-bar, .gk-consent-banner')]
    .filter(element => getComputedStyle(element).position === 'fixed' && element.getClientRects().length)
    .map(element => element.getBoundingClientRect().top)
  return {
    safeTop: Math.max(top, header?.getBoundingClientRect().bottom ?? 0) + 9,
    safeBottom: Math.min(bottom, ...fixedBars) - 9,
  }
}

export default function ShoppingTour({ pathname }) {
  const navigate = useNavigate()
  const { search } = useLocation()
  const [invitationBottom, setInvitationBottom] = useState(16)
  const onCatalog = pathname === '/' || pathname === '/marketplace'
  const onProduct = pathname.startsWith('/product/')
  const [active, setActive] = useState(isShoppingTourActive)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(dismissedKey) === '1')
  const [quantitySeen, setQuantitySeen] = useState(false)
  const [target, setTarget] = useState(null)
  const step = onCatalog ? openModel : onProduct ? (quantitySeen ? addToCart : pickQuantity)
    : pathname === '/cart' ? checkout : pathname === '/checkout' ? delivery : null
  const analyticsPreference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference)
  const waitingForCookies = analyticsEnabled && !analyticsPreference && !active
  const atSignInGate = pathname === '/account' && /^\/checkout(?:\?|$)/.test(new URLSearchParams(search).get('returnTo') || '')
  const canRemoveTourItem = useSyncExternalStore(subscribeCart, () => Boolean(tourCartItem()))

  function tourCartItem() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(tourItemKey) || 'null')
      return saved && readCart().find(item => item.id === saved.id && item.quantity === saved.quantity)
    } catch { return null }
  }

  function goBack() {
    const product = sessionStorage.getItem(tourProductKey) || ''
    if (step === addToCart) setQuantitySeen(false)
    else if (step === delivery) navigate('/cart')
    else if (step === checkout && /^\/product\/[a-z0-9-]+$/i.test(product)) navigate(product)
    else navigate('/marketplace')
  }

  function finish() {
    sessionStorage.removeItem(tourActiveKey)
    sessionStorage.removeItem(tourProductKey)
    sessionStorage.removeItem(tourItemKey)
    localStorage.setItem(dismissedKey, '1')
    setActive(false)
    setDismissed(true)
  }

  function removeItemAndFinish() {
    const item = tourCartItem()
    if (item) writeCart(readCart().filter(cartItem => cartItem.id !== item.id))
    finish()
    if (item && pathname === '/checkout') navigate('/cart', { replace: true })
  }

  useEffect(() => {
    if (active && onProduct) sessionStorage.setItem(tourProductKey, pathname)
  }, [active, onProduct, pathname])

  useEffect(() => {
    function syncDismissal(event) {
      if (event.key === dismissedKey && event.newValue === '1') {
        sessionStorage.removeItem(tourActiveKey)
        sessionStorage.removeItem(tourProductKey)
        sessionStorage.removeItem(tourItemKey)
        setActive(false)
        setDismissed(true)
      }
    }
    window.addEventListener('storage', syncDismissal)
    return () => window.removeEventListener('storage', syncDismissal)
  }, [])

  useEffect(() => {
    if (!active || !step || waitingForCookies) return
    let element
    function measure() {
      const next = document.querySelector(step.selector)
      if (!next) { setTarget(null); return }
      if (next !== element) {
        element = next
        const { top, bottom } = positionOf(next)
        const { safeTop, safeBottom } = tourViewport()
        if (top < safeTop || bottom > safeBottom) {
          next.scrollIntoView({ block: 'center', behavior: 'instant' })
        }
      }
      const box = { ...positionOf(next), ...tourViewport() }
      setTarget(previous => previous?.step === step && Object.keys(box).every(key => previous[key] === box[key])
        ? previous : { ...box, step })
    }
    function onKey(event) { if (event.key === 'Escape') finish() }
    const observer = new MutationObserver(measure)
    observer.observe(document.querySelector('main') || document.body, { childList: true, subtree: true })
    window.addEventListener('resize', measure)
    document.addEventListener('scroll', measure, { passive: true, capture: true })
    window.visualViewport?.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('scroll', measure)
    window.addEventListener('keydown', onKey)
    measure()
    return () => {
      observer.disconnect()
      document.removeEventListener('scroll', measure, true)
      window.visualViewport?.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('keydown', onKey)
    }
  }, [active, step, waitingForCookies])

  const box = target?.step === step ? target : null
  const showInvitation = !active || !step || !box

  useEffect(() => {
    if (!showInvitation || dismissed) return
    function positionInvitation() {
      setInvitationBottom(Math.max(16, window.innerHeight - tourViewport().safeBottom))
    }
    const observer = new MutationObserver(positionInvitation)
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', positionInvitation)
    window.visualViewport?.addEventListener('resize', positionInvitation)
    positionInvitation()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', positionInvitation)
      window.visualViewport?.removeEventListener('resize', positionInvitation)
    }
  }, [showInvitation, dismissed])

  if (dismissed || atSignInGate || waitingForCookies) return null
  const inView = box && box.bottom > box.safeTop && box.top < box.safeBottom
  const highlightTop = inView ? Math.max(box.top - 3, box.safeTop) : 0
  const highlightBottom = inView ? Math.min(box.bottom + 3, box.safeBottom) : 0
  const spaceAbove = box ? highlightTop - box.safeTop : 0
  const spaceBelow = box ? box.safeBottom - highlightBottom : 0
  const above = spaceAbove > spaceBelow
  const panelRoom = Math.max(0, (above ? spaceAbove : spaceBelow) - 8)
  const separate = inView && panelRoom >= 128
  const panelMaxHeight = box ? Math.max(0, box.safeBottom - box.safeTop) : 160

  return <>
    {showInvitation && createPortal(<aside className={`shopping-guide${!active ? ' shopping-guide--compact' : ''}`} aria-labelledby="shopping-guide-title" style={{ bottom: invitationBottom }}>
      {active && <span className="shopping-guide__icon" aria-hidden="true"><Map size={20} /></span>}
      <div className="shopping-guide__copy">
        <h2 id="shopping-guide-title">{active ? 'Ordering tour in progress' : 'First order?'}</h2>
        {active && <p>{step ? 'This step will appear when its controls are ready.' : 'Continue from your current step.'}</p>}
      </div>
      {(!active || !step) && <button type="button" className="shopping-tour-start" onClick={() => {
        sessionStorage.setItem(tourActiveKey, '1')
        if (step) setActive(true)
        else navigate('/marketplace')
      }}>{active ? 'Resume tour' : 'Take a tour'} <ArrowRight size={16} aria-hidden="true" /></button>}
      <button type="button" className="shopping-guide__dismiss" onClick={finish}>{active ? 'Skip tour' : 'Dismiss'}</button>
      {active && canRemoveTourItem && <button type="button" className="shopping-guide__remove min-h-11 text-sm font-semibold" onClick={removeItemAndFinish}>Remove tour item and exit</button>}
    </aside>, document.body)}
    {active && box && createPortal(<>
      {inView && <div className="shopping-tour-highlight" aria-hidden="true" style={{
        left: box.left - 3, top: highlightTop, width: box.right - box.left + 6, height: highlightBottom - highlightTop,
      }} />}
      <section className="shopping-tour-panel" aria-label={box ? step.title : 'Shopping tour'} style={{
        left: box ? Math.max(12, Math.min(box.left, window.innerWidth - 332)) : 12,
        maxHeight: separate ? panelRoom : Math.min(160, panelMaxHeight),
        ...(separate && above ? { bottom: window.innerHeight - highlightTop + 8 }
          : separate ? { top: highlightBottom + 8 }
          : { top: box?.safeTop ?? 80 }),
      }}>
        <div aria-live="polite">
          <p>Step {steps.indexOf(step) + 1} of {steps.length}</p>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
        </div>
        <div className="shopping-tour-actions">
          {step !== openModel && <button type="button" onClick={goBack}>Back</button>}
          <button type="button" onClick={finish}>{step === delivery ? 'Done' : 'Skip tour'}</button>
          {step === pickQuantity && box && <button type="button" className="shopping-tour-next" onClick={() => setQuantitySeen(true)}>Next</button>}
        </div>
        {canRemoveTourItem && <button type="button" className="min-h-11 text-sm" onClick={removeItemAndFinish}>Remove tour item and exit</button>}
      </section>
    </>, document.body)}
  </>
}
