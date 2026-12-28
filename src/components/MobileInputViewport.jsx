import { useEffect } from 'react'

// iOS moves fixed bottom bars into the visual viewport above the keyboard.
// Keep secondary navigation out of the way while the shopper is typing.
export default function MobileInputViewport() {
  useEffect(() => {
    const root = document.documentElement
    const viewport = window.visualViewport
    const mobile = window.matchMedia('(max-width: 1023px)')
    let baseline = Math.max(window.innerHeight, root.clientHeight)
    let frame
    let pointerActive = false
    function update() {
      const element = document.activeElement
      const editing = element instanceof HTMLElement && (
        element.isContentEditable || element.tagName === 'TEXTAREA' ||
        (element.tagName === 'INPUT' && !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'hidden'].includes(element.type))
      )
      const zoomed = viewport && Math.abs(viewport.scale - 1) > 0.05
      const layoutHeight = Math.max(window.innerHeight, root.clientHeight)
      // Normal browser-toolbar movement is smaller than an onscreen keyboard.
      const covered = !zoomed && viewport && Math.max(layoutHeight, baseline) - viewport.height > 150
      // A focused field blurs on pointerdown, before the button's click. Do not
      // restore a dock over that button between pointerdown and pointerup.
      if (pointerActive && root.hasAttribute('data-mobile-input-active') && !editing && !covered) return
      if (!editing && !covered) baseline = layoutHeight
      root.toggleAttribute('data-mobile-input-active', mobile.matches && (editing || Boolean(covered)))
    }
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    function orient() { baseline = Math.max(window.innerHeight, root.clientHeight); schedule() }
    function pointerStart() { pointerActive = true }
    function pointerEnd() { pointerActive = false; schedule() }
    document.addEventListener('pointerdown', pointerStart, true)
    document.addEventListener('pointerup', pointerEnd, true)
    document.addEventListener('pointercancel', pointerEnd, true)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', schedule)
    window.addEventListener('resize', schedule)
    window.addEventListener('orientationchange', orient)
    viewport?.addEventListener('resize', schedule)
    viewport?.addEventListener('scroll', schedule)
    mobile.addEventListener('change', schedule)
    update()
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', schedule)
      document.removeEventListener('pointerdown', pointerStart, true)
      document.removeEventListener('pointerup', pointerEnd, true)
      document.removeEventListener('pointercancel', pointerEnd, true)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('orientationchange', orient)
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
      mobile.removeEventListener('change', schedule)
      root.removeAttribute('data-mobile-input-active')
    }
  }, [])
  return null
}
