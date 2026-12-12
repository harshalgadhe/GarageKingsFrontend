import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { analyticsEnabled, analyticsPreferencesEvent, getAnalyticsPreference, setAnalyticsPreference, subscribeAnalyticsPreference, trackShoppingClick, updateAnalyticsPage } from '../lib/analytics'

export default function StorefrontAnalytics() {
  const { pathname } = useLocation()
  const preference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference)
  const [editing, setEditing] = useState(false)
  const privatePage = /^\/(admin|account|preview-sign-in)(\/|$)/i.test(pathname)

  useLayoutEffect(() => {
    updateAnalyticsPage(pathname, preference === 'allowed')
  }, [pathname, preference])

  useEffect(() => {
    if (!analyticsEnabled) return
    const open = () => setEditing(true)
    const track = event => trackShoppingClick(event.target.closest?.('[data-analytics-action]')?.dataset.analyticsAction)
    window.addEventListener(analyticsPreferencesEvent, open)
    document.addEventListener('click', track, true)
    return () => {
      window.removeEventListener(analyticsPreferencesEvent, open)
      document.removeEventListener('click', track, true)
    }
  }, [])

  if (!analyticsEnabled || privatePage || (preference && !editing)) return null
  const choose = value => {
    setAnalyticsPreference(value)
    setEditing(false)
  }

  return (
    <aside aria-label="Analytics preferences" className="fixed inset-x-3 bottom-24 z-50 max-w-sm rounded-2xl border border-[#ded4c6] bg-[#fffcf6] p-4 text-[#2e2722] shadow-lg sm:left-auto sm:right-5 lg:bottom-5">
      <h2 className="font-semibold">Analytics preferences</h2>
      <p className="mt-1 text-sm">Allow Google Analytics to measure how shoppers browse and use the store?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => choose('declined')} className="min-h-11 rounded-lg border border-[#b8afa4] px-3 text-sm font-semibold">Decline</button>
        <button type="button" onClick={() => choose('allowed')} className="min-h-11 rounded-lg bg-[#a5252e] px-3 text-sm font-semibold text-white">Allow analytics</button>
      </div>
    </aside>
  )
}
