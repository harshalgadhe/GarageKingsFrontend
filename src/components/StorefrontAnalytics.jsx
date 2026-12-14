import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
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
    <aside aria-label="Cookie preferences" className="gk-consent-banner fixed inset-x-3 bottom-[calc(72px+var(--gk-dock-inset))] z-[70] flex max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-[#ded4c6] bg-[#fffcf6] p-4 text-[#2e2722] shadow-lg lg:inset-x-auto lg:bottom-5 lg:right-5">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">Help us improve Garage Kings</h2>
        <p className="text-sm">Allow optional analytics cookies to help us spot where shoppers get stuck and make it easier to find models and check out. <Link to="/policies" className="font-semibold underline">Privacy policy</Link></p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => choose('declined')} className="min-h-11 rounded-lg border border-[#b8afa4] px-3 text-sm font-semibold">Decline optional cookies</button>
        <button type="button" onClick={() => choose('allowed')} className="shop-purchase min-h-11 rounded-lg px-3 text-sm font-semibold">Allow optional cookies</button>
      </div>
    </aside>
  )
}
