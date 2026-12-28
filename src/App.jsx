import MobileInputViewport from './components/MobileInputViewport'
import { StorefrontTheme } from './components/StorefrontTheme'
import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { Analytics } from '@vercel/analytics/react'
import { SmoothScrollProvider } from './providers/SmoothScroll'
import { LoadingProvider } from './providers/LoadingProvider'
import Marketplace from './pages/Marketplace'
import StorefrontAnalytics from './components/StorefrontAnalytics'
import PageLoader from './components/PageLoader'
import { analyticsEnabled } from './lib/analytics'
import { SeasonalFireworks } from './components/common/Holiday'

const STALE_CHUNK_RELOAD_KEY = 'gk-stale-chunk-reload'

function lazyWithDeploymentRecovery(importPage) {
  return lazy(async () => {
    try {
      const page = await importPage()
      sessionStorage.removeItem(STALE_CHUNK_RELOAD_KEY)
      return page
    } catch (error) {
      const message = String(error?.message || error)
      const staleChunk = /dynamically imported module|module script|importing a module script/i.test(message)
      const lastReload = Number(sessionStorage.getItem(STALE_CHUNK_RELOAD_KEY) || 0)

      if (staleChunk && Date.now() - lastReload > 60_000) {
        sessionStorage.setItem(STALE_CHUNK_RELOAD_KEY, String(Date.now()))
        window.location.reload()
        return new Promise(() => {})
      }

      throw error
    }
  })
}

// Lazy-loaded page routes keep the initial JS bundle smaller
// and defers parsing of heavy admin/account/product pages until needed.
// Keep the catalog in the app shell. Other destinations load with the existing page spinner.
const BrandsIndex = lazyWithDeploymentRecovery(() => import('./pages/BrandsIndex'))
const SearchPage = lazyWithDeploymentRecovery(() => import('./pages/SearchPage'))
const PreviewSignIn = lazyWithDeploymentRecovery(() => import('./pages/PreviewSignIn'))
const Collections = lazyWithDeploymentRecovery(() => import('./pages/Collections'))
const ProductDetail = lazyWithDeploymentRecovery(() => import('./pages/ProductDetail'))
const Cart       = lazyWithDeploymentRecovery(() => import('./pages/Cart'))
const Checkout   = lazyWithDeploymentRecovery(() => import('./pages/Checkout'))
const Account    = lazyWithDeploymentRecovery(() => import('./pages/Account'))
const OrderReceipt = lazyWithDeploymentRecovery(() => import('./pages/OrderReceipt'))
const Admin      = lazyWithDeploymentRecovery(() => import('./pages/Admin'))
const Help       = lazyWithDeploymentRecovery(() => import('./pages/Help'))
const Policies   = lazyWithDeploymentRecovery(() => import('./pages/Policies'))
const BrandPage  = lazyWithDeploymentRecovery(() => import('./pages/BrandPage'))
const NotFound   = lazyWithDeploymentRecovery(() => import('./pages/NotFound'))

function LegacyHashRedirect() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (['/', '/marketplace'].includes(location.pathname) && location.hash === '#marketplace-search-input') {
      navigate('/search', { replace: true })
      return
    }
    if (location.pathname !== '/' || !location.hash) return
    const cleanRoute = { '#brands': '/brands', '#collections': '/collections', '#archive': '/marketplace', '#hero': '/' }[location.hash]
    if (cleanRoute) navigate(cleanRoute, { replace: true })
  }, [location.hash, location.pathname, navigate])

  return null
}

export default function App() {
  return (
    <Router useTransitions={false}>
      <LegacyHashRedirect />
      {analyticsEnabled && <StorefrontAnalytics />}
      <StorefrontTheme>
        <MobileInputViewport />
        <SeasonalFireworks />
        <SmoothScrollProvider>
          <LoadingProvider>
            {/* Suspense must be inside LoadingProvider so lazy pages can call useLoading() */}
            <Suspense fallback={<PageLoader className="h-[100dvh]" />}>
              <Routes>
                <Route path="/"            element={<Marketplace />} />
                <Route path="/about"       element={<Navigate to="/" replace />} />
                <Route path="/admin"       element={<Admin />} />
                <Route path="/account"     element={<Account />} />
                <Route path="/account/orders/:id/receipt" element={<OrderReceipt />} />
                <Route path="/marketplace" element={<Marketplace />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/brands" element={<BrandsIndex />} />
                <Route path="/brands/:slug" element={<BrandPage />} />
                <Route path="/collections" element={<Collections />} />
                <Route path="/help"        element={<Help />} />
                <Route path="/policies"    element={<Policies />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/cart"        element={<Cart />} />
                <Route path="/checkout"    element={<Checkout />} />
                {import.meta.env.VITE_WIFI_PREVIEW === 'true' && <Route path="/preview-sign-in" element={<PreviewSignIn />} />}
                <Route path="*"            element={<NotFound />} />
              </Routes>
            </Suspense>
          </LoadingProvider>
        </SmoothScrollProvider>
      </StorefrontTheme>
      {__VERCEL_TELEMETRY__ && <><SpeedInsights /><Analytics /></>}
    </Router>
  )
}
