import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { analyticsEnabled, analyticsPreferencesEvent, getAnalyticsPreference, setAnalyticsPreference, subscribeAnalyticsPreference, trackShoppingClick, updateAnalyticsPage } from '../lib/analytics'

export default function StorefrontAnalytics() {
  const { pathname } = useLocation()
  const preference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference)
  const [editing, setEditing] = useState(false)
  const privatePage = /^\/(admin|account|preview-sign-in)(\/|$)/i.test(pathname)
  const purchasePage = /^\/(cart|checkout)(\/|$)/i.test(pathname)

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

  if (!analyticsEnabled || privatePage || (!editing && (preference || purchasePage))) return null
  const choose = value => {
    setAnalyticsPreference(value)
    setEditing(false)
  }

  return (
    <aside aria-label="Analytics preferences" className="fixed inset-x-3 top-[calc(4.75rem+env(safe-area-inset-top))] z-[70] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-[#ded4c6] bg-[#fffcf6] px-3 py-2 text-[#2e2722] lg:inset-x-auto lg:bottom-5 lg:right-5 lg:top-auto">
      <p className="text-sm">Allow Google Analytics to measure browsing?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => choose('declined')} className="min-h-11 rounded-lg border border-[#b8afa4] px-3 text-sm font-semibold">Decline</button>
        <button type="button" onClick={() => choose('allowed')} className="min-h-11 rounded-lg border border-[#b8afa4] px-3 text-sm font-semibold">Allow analytics</button>
      </div>
    </aside>
  )
}
