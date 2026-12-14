import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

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

export default function ShoppingTour({ pathname }) {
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
    if (!active || !step) return
    let element
    function measure() {
      const next = document.querySelector(step.selector)
      if (!next) { setTarget(null); return }
      if (next !== element) {
        element = next
        const { top, bottom } = positionOf(next)
        if (top < 76 || bottom > window.innerHeight - 78) {
          next.scrollIntoView({ block: 'center', behavior: 'instant' })
        }
      }
      const box = positionOf(next)
      setTarget(previous => previous?.step === step && Object.keys(box).every(key => previous[key] === box[key])
        ? previous : { ...box, step })
    }
    function onKey(event) { if (event.key === 'Escape') finish() }
    const observer = new MutationObserver(measure)
    observer.observe(document.querySelector('main') || document.body, { childList: true, subtree: true })
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    window.addEventListener('keydown', onKey)
    measure()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('keydown', onKey)
    }
  }, [active, step])

  if (!step || (!active && (dismissed || (!onCatalog && !onProduct)))) return null

  const box = target?.step === step ? target : null
  const above = box && window.innerHeight - box.bottom < 235 && box.top > 220
  const panelTop = box ? Math.min(Math.max(76, window.innerHeight - 210), Math.max(76, box.bottom + 12)) : 78

  return <>
    {!active && <aside className="shopping-guide" aria-label="Shopping guide">
      <button type="button" className="shopping-tour-start" onClick={() => {
        sessionStorage.setItem(activeKey, '1')
        setActive(true)
      }}>Show me how to order</button>
      <button type="button" onClick={finish}>Dismiss</button>
    </aside>}
    {active && createPortal(<>
      {box && <div className="shopping-tour-highlight" aria-hidden="true" style={{
        left: box.left - 3, top: box.top - 3, width: box.right - box.left + 6, height: box.bottom - box.top + 6,
      }} />}
      <section className="shopping-tour-panel" aria-label={box ? step.title : 'Shopping tour'} style={{
        left: box ? Math.max(12, Math.min(box.left, window.innerWidth - 332)) : 12,
        ...(above ? { bottom: window.innerHeight - box.top + 12 } : { top: panelTop }),
      }}>
        <div aria-live="polite">
          <h2>{box ? step.title : 'Shopping tour'}</h2>
          <p>{box ? step.text : 'Keep browsing to continue the tour.'}</p>
        </div>
        <div className="shopping-tour-actions">
          <button type="button" onClick={finish}>{step === delivery && box ? 'Done' : 'End tour'}</button>
          {step === pickQuantity && box && <button type="button" className="shopping-tour-next" onClick={() => setQuantitySeen(true)}>Next</button>}
        </div>
      </section>
    </>, document.body)}
  </>
}
