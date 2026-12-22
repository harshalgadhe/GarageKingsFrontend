const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim()
export const analyticsEnabled = import.meta.env.PROD
  && /^(www\.)?garagekingsindia\.com$/.test(window.location.hostname)
  && /^G-[A-Z0-9]+$/.test(measurementId || '')

const preferenceKey = 'gk-analytics-consent'
const preferenceEvent = 'gk-analytics-preference'
export const analyticsPreferencesEvent = 'gk-open-analytics-preferences'
const storefrontPages = /^\/(?:marketplace|brands(?:\/[a-z0-9-]+)?|product\/[a-z0-9-]+|collections|cart|checkout|about|help|policies)?$/i
const clickActions = new Set(['brand', 'featured_model', 'collector_pick', 'all_collector_picks', 'view_cart', 'whatsapp', 'instagram', 'product_gallery'])
const productEvents = new Set(['view_item', 'add_to_cart', 'begin_checkout'])
const adConsent = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }
let preference = null
let initialized = false
let activePage = ''
let lastPage = ''

export function getAnalyticsPreference() {
  if (preference) return preference
  try {
    const saved = localStorage.getItem(preferenceKey)
    return saved === 'allowed' || saved === 'declined' ? saved : null
  } catch {
    return null
  }
}

export function setAnalyticsPreference(value) {
  preference = value
  try { localStorage.setItem(preferenceKey, value) } catch { /* In-memory preference still applies. */ }
  window.dispatchEvent(new Event(preferenceEvent))
}

export function subscribeAnalyticsPreference(listener) {
  window.addEventListener(preferenceEvent, listener)
  return () => window.removeEventListener(preferenceEvent, listener)
}

export function updateAnalyticsPage(path, allowed) {
  if (!analyticsEnabled) return
  activePage = allowed && storefrontPages.test(path) ? `${window.location.origin}${path}` : ''
  window[`ga-disable-${measurementId}`] = !activePage
  if (!activePage) {
    lastPage = ''
    return
  }

  if (!initialized) {
    initialized = true
    window.dataLayer = window.dataLayer || []
    window.gtag = function () { window.dataLayer.push(arguments) }
    window.gtag('consent', 'default', { ...adConsent, analytics_storage: 'granted' })
    window.gtag('js', new Date())
    window.gtag('config', measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: activePage,
    })
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
    document.head.appendChild(script)
  }

  if (activePage === lastPage) return
  const pageReferrer = lastPage || (document.referrer ? new URL(document.referrer).origin : '')
  lastPage = activePage
  window.gtag('set', { page_location: activePage, page_referrer: pageReferrer })
  window.gtag('event', 'page_view', { page_location: activePage, page_referrer: pageReferrer })
}

export function trackShoppingClick(action) {
  if (activePage && clickActions.has(action)) window.gtag('event', 'storefront_click', { action_name: action })
}

export function trackProductAnalytics(event, products) {
  if (!activePage || !productEvents.has(event)) return
  const items = products.flatMap(product => {
    const id = String(product.productId || product.id || '')
    if (!/^[a-z0-9-]{1,100}$/i.test(id)) return []
    return [{
      item_id: id,
      item_name: product.name?.slice(0, 100),
      item_brand: product.brand?.slice(0, 100),
      quantity: Number(product.quantity) || 1,
    }]
  })
  if (items.length) window.gtag('event', event, { currency: 'INR', items })
}
