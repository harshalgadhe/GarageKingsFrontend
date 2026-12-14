import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Map } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const dismissedKey = 'gk-shopping-tour-dismissed'
const activeKey = 'gk-shopping-tour-active'
const openModel = { selector: '.shop-grid a.shop-card__media', title: 'Open a model', text: 'Tap a product photo to see its price, availability, and photos.' }
const pickQuantity = { selector: '[data-order-tour="quantity"]', title: 'Choose a quantity', text: 'Use the minus and plus buttons to choose how many you want.' }
const addToCart = { selector: '[data-order-tour="add"]', title: 'Add the model to your cart', text: 'Tap the highlighted button to review your selection in the cart.' }
const checkout = { selector: '[data-order-tour="checkout"]', title: 'Go to checkout', text: 'Review your cart, then tap Proceed to Checkout. Sign in if prompted.' }
const delivery = { selector: '[data-order-tour="delivery"]', title: 'Choose how to receive your models', text: 'Ship eligible models now, or hold them in My Garage. At payment, follow the UPI instructions and upload your screenshot for review.' }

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
  const [invitationBottom, setInvitationBottom] = useState(16)
  const onCatalog = pathname === '/' || pathname === '/marketplace'
  const onProduct = pathname.startsWith('/product/')
  const [active, setActive] = useState(() => sessionStorage.getItem(activeKey) === '1')
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(dismissedKey) === '1')
  const [quantitySeen, setQuantitySeen] = useState(false)
  const [target, setTarget] = useState(null)
  const step = onCatalog ? openModel : onProduct ? (quantitySeen ? addToCart : pickQuantity)
    : pathname === '/cart' ? checkout : pathname === '/checkout' ? delivery : null

  function finish() {
    sessionStorage.removeItem(activeKey)
    localStorage.setItem(dismissedKey, '1')
    setActive(false)
    setDismissed(true)
  }

  useEffect(() => {
    function syncDismissal(event) {
      if (event.key === dismissedKey && event.newValue === '1') {
        sessionStorage.removeItem(activeKey)
        setActive(false)
        setDismissed(true)
      }
    }
    window.addEventListener('storage', syncDismissal)
    return () => window.removeEventListener('storage', syncDismissal)
  }, [])

  useEffect(() => {
    if (!active || !step) return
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
  }, [active, step])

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

  if (dismissed) return null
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
    {showInvitation && createPortal(<aside className="shopping-guide" aria-labelledby="shopping-guide-title" style={{ bottom: invitationBottom }}>
      <span className="shopping-guide__icon" aria-hidden="true"><Map size={20} /></span>
      <div className="shopping-guide__copy">
        <h2 id="shopping-guide-title">{active ? 'Ordering tour in progress' : 'First time ordering?'}</h2>
        <p>{active ? 'Return to the highlighted control to continue.' : 'Follow a quick tour from choosing a model to checkout.'}</p>
      </div>
      <button type="button" className="shopping-tour-start" onClick={() => {
        sessionStorage.setItem(activeKey, '1')
        if (onCatalog || onProduct) setActive(true)
        else navigate('/marketplace')
      }}>{active ? 'Resume tour' : 'Start tour'} <ArrowRight size={16} aria-hidden="true" /></button>
      <button type="button" className="shopping-guide__dismiss" onClick={finish}>Dismiss</button>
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
          <h2>{step.title}</h2>
          <p>{step.text}</p>
        </div>
        <div className="shopping-tour-actions">
          <button type="button" onClick={finish}>{step === delivery && box ? 'Done' : 'End tour'}</button>
          {step === pickQuantity && box && <button type="button" className="shopping-tour-next" onClick={() => setQuantitySeen(true)}>Next</button>}
        </div>
      </section>
    </>, document.body)}
  </>
}
