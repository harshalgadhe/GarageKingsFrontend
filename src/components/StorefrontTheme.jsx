import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'

const key = 'gk-storefront-theme'
const ThemeContext = createContext(null)

function readMode() {
  try {
    const value = localStorage.getItem(key)
    if (value === 'dark') return value
  } catch { /* Private browsing can disable storage. */ }
  return 'light'
}

export function StorefrontTheme({ children }) {
  const [mode, setMode] = useState(readMode)
  const { pathname } = useLocation()
  const admin = /^\/admin(?:\/|$)/i.test(pathname)
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!admin && mode === 'dark') root.dataset.storeTheme = 'dark'
    else delete root.dataset.storeTheme
    return () => { delete root.dataset.storeTheme }
  }, [mode, admin])

  useEffect(() => {
    const sync = event => {
      if (event.key === key || event.key === null) setMode(readMode())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function choose(value) {
    const root = document.documentElement
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (animate && document.startViewTransition) {
      root.classList.add('theme-changing')
      const transition = document.startViewTransition(() => flushSync(() => setMode(value)))
      transition.finished.finally(() => root.classList.remove('theme-changing'))
    } else {
      setMode(value)
    }
    try { localStorage.setItem(key, value) } catch { /* Keep the in-memory choice. */ }
  }
  return <ThemeContext.Provider value={admin ? null : { mode, choose }}>{children}</ThemeContext.Provider>
}

export function ThemeToggle() {
  const theme = useContext(ThemeContext)
  if (!theme) return null
  const dark = theme.mode === 'dark'
  const next = dark ? 'light' : 'dark'
  const label = 'Switch to ' + next + ' mode'
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label}
      onClick={() => theme.choose(next)}>
      <Sun size={20} aria-hidden="true" />
      <Moon size={19} aria-hidden="true" />
    </button>
  )
}
