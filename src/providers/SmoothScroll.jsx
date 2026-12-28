import Lenis from 'lenis'
import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const LenisContext = createContext(null)

export function useLenis() {
  return useContext(LenisContext)
}

export function SmoothScrollProvider({ children }) {
  const lenisRef = useRef(null)
  const location = useLocation()
  const navigationType = useNavigationType()
  const previous = useRef(null)
  const positions = useRef(null)
  if (!positions.current) {
    try { positions.current = new Map(JSON.parse(sessionStorage.getItem('gk-scroll-history') || '[]')) } catch { positions.current = new Map() }
  }
  const restoring = useRef(false)

  useEffect(() => {
    const oldMode = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const remember = () => {
      if (!restoring.current && previous.current) positions.current.set(previous.current.key, Math.max(0, window.scrollY))
    }
    const persist = () => {
      remember()
      try { sessionStorage.setItem('gk-scroll-history', JSON.stringify([...positions.current].slice(-50))) } catch {}
    }
    window.addEventListener('scroll', remember, { passive: true })
    // Snapshot before React swaps the page: a shorter loading view can clamp
    // scrollY before the next route's layout effect runs.
    document.addEventListener('click', remember, true)
    window.addEventListener('popstate', remember, true)
    window.addEventListener('pagehide', persist)
    return () => {
      persist()
      window.history.scrollRestoration = oldMode
      window.removeEventListener('scroll', remember)
      document.removeEventListener('click', remember, true)
      window.removeEventListener('popstate', remember, true)
      window.removeEventListener('pagehide', persist)
    }
  }, [])

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.35,
      easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.15,
      infinite: false,
    })

    lenisRef.current = lenis

    let frame = 0
    const raf = (time) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  useLayoutEffect(() => {
    const last = previous.current
    while (positions.current.size > 50) positions.current.delete(positions.current.keys().next().value)
    previous.current = { key: location.key, path: location.pathname }
    try {
      sessionStorage.setItem('gk-scroll-history', JSON.stringify([...positions.current].slice(-50)))
      if (/^\/(?:$|marketplace$|search$|brands(?:\/|$)|product\/|collections$)/.test(location.pathname)) sessionStorage.setItem('gk-last-browsing-path', location.pathname + location.search + location.hash)
    } catch {}
    const move = value => {
      lenisRef.current?.resize()
      lenisRef.current?.scrollTo(value, { immediate: true, force: true })
      window.scrollTo({ top: value, behavior: 'instant' })
    }
    if (navigationType !== 'POP') {
      if (last?.path !== location.pathname) move(0)
      return
    }
    const target = positions.current.get(location.key)
    if (!Number.isFinite(target)) return
    restoring.current = true
    let observer, timer, frame, stopped = false
    const stop = () => {
      if (stopped) return
      stopped = true
      restoring.current = false
      observer?.disconnect()
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      for (const event of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(event, stop)
    }
    const restore = () => {
      if (stopped) return
      move(target)
      if (Math.abs(window.scrollY - target) < 2) stop()
    }
    // Lazy routes/data may not have enough height yet. Retry as content grows,
    // but stop immediately if the user starts interacting with the page.
    observer = new ResizeObserver(restore)
    observer.observe(document.body)
    timer = setTimeout(stop, 10000)
    frame = requestAnimationFrame(restore)
    for (const event of ['wheel', 'touchstart', 'keydown']) window.addEventListener(event, stop, { passive: true })
    return stop
  }, [location.key, location.pathname, location.search, location.hash, navigationType])

  return (
    <LenisContext.Provider value={lenisRef}>{children}</LenisContext.Provider>
  )
}

export function scrollToSection(lenisRef, target, offset = -88) {
  const el = typeof target === 'string' ? document.getElementById(target) : target
  if (!el) return

  const lenis = lenisRef?.current
  if (lenis) {
    lenis.scrollTo(el, {
      offset,
      duration: 2.4,
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
    })
    return
  }

  const top = el.getBoundingClientRect().top + window.scrollY + offset
  window.scrollTo({ top, behavior: 'smooth' })
}
