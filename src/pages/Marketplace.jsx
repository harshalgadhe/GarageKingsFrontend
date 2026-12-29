import { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore, useCallback } from 'react'
import { ArrowRight, ShoppingBag, X } from 'lucide-react'
import { getCars } from '../lib/db'
import { getBrandDirectory } from '../lib/featuredBrands'
import { logError } from '../lib/telemetry'
import Navigation from '../components/Navigation'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Footer from '../components/Footer'
import { MarketplaceGridSkeleton } from '../components/Skeletons'
import PageLoader from '../components/PageLoader'
import ShopProductCard from '../components/common/ShopProductCard'
import CommandBar from '../components/common/CommandBar'
import { countCartModels, subscribeCart } from '../lib/cart'
import BrandRail from '../components/common/BrandRail'
import CatalogHero from '../components/common/CatalogHero'
import { HolidayHero, Snowfall, TreeRun, useHoliday } from '../components/common/Holiday'

function catalogOrderType(params) {
  const value = params.get('orderType') || params.get('availability')
  return value === 'in-stock' || value === 'pre-order' ? value : 'all'
}
const catalogAvailability = params => params.get('availability') === 'sold-out' ? 'sold-out' : 'available'
const catalogSort = params => ['price-asc', 'price-desc'].includes(params.get('sort')) ? params.get('sort') : 'newest'
let lastCatalog

export default function Marketplace() {
  const cartCount = useSyncExternalStore(subscribeCart, countCartModels)
  const location = useLocation()
  const initial = useRef(window.history.state?.catalogView ?? (lastCatalog && (!location.search || lastCatalog.search === location.search) ? lastCatalog : null)).current
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  const cached = useRef(initial?.mobile === isMobile && Date.now() - initial.savedAt < 60_000 ? initial : null)
  const [cars, setCars] = useState(() => cached.current?.cars || [])
  const [backendBrands, setBackendBrands] = useState([])
  const [isLoading, setIsLoading] = useState(() => !cached.current)
  const [loadedFilters, setLoadedFilters] = useState(() => cached.current?.filtersKey ?? null)
  const [error, setError] = useState('')
  const initialSearch = new URLSearchParams(window.location.search).get('search') || ''
  const [searchQuery, setSearchQuery] = useState(initialSearch || initial?.searchQuery || '')
  
  // Pagination & Filtering States
  const [page, setPage] = useState(() => cached.current?.page || (!isMobile && initial?.page) || 1)
  const [retry, setRetry] = useState(0)
  const [totalPages, setTotalPages] = useState(() => cached.current?.totalPages || 1)
  const [totalItems, setTotalItems] = useState(() => cached.current?.totalItems || 0)
  const [brandFilter, setBrandFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return initial?.brandFilter ?? (params.get('brand') || 'All');
  })
  const [scaleFilter, setScaleFilter] = useState(() => initial?.scaleFilter ?? (new URLSearchParams(location.search).get('scale') || 'All'))
  const [availability, setAvailability] = useState(() => initial?.availability ?? catalogAvailability(new URLSearchParams(location.search)))
  const [orderType, setOrderType] = useState(() => initial?.orderType ?? catalogOrderType(new URLSearchParams(location.search)))
  const [sort, setSort] = useState(() => initial?.sort ?? catalogSort(new URLSearchParams(location.search)))

  const brandsRequest = useRef(null)
  const catalog = useRef(null)
  const catalogEnd = useRef(null)
  const mobilePager = useRef(null)
  const previousSearch = useRef(location.search)
  const snapshot = useRef(null)
  const loadedAt = useRef(cached.current?.savedAt || 0)
  const navigate = useNavigate()
  const filtersKey = JSON.stringify([brandFilter, scaleFilter, searchQuery, availability, orderType, sort])
  const filterLoading = loadedFilters !== null && loadedFilters !== filtersKey
  const pageLoading = isLoading && (!isMobile || page === 1)
  const updatingResults = pageLoading || filterLoading
  const showOpening = (page === 1 || isMobile) && !searchQuery
  const season = useHoliday()
  const christmas = showOpening && season === 'christmas'
  const showMobilePager = isMobile && !updatingResults && cars.length > 0 &&
    (page < totalPages || isLoading || (page > 1 && error))
  useLayoutEffect(() => {
    snapshot.current = { search: location.search, mobile: isMobile, cars: loadedFilters === filtersKey ? cars : [],
      page: isLoading || error || loadedFilters !== filtersKey ? Math.max(1, isMobile && loadedFilters === filtersKey ? page - 1 : 1) : page,
      totalPages, totalItems, filtersKey, brandFilter, scaleFilter, availability, orderType, sort, searchQuery,
      savedAt: loadedFilters === filtersKey && cars.length ? loadedAt.current : 0 }
  })
  useEffect(() => {
    function rememberCatalog() {
      const view = snapshot.current
      if (!view) return
      window.history.replaceState({ ...window.history.state, catalogView: {
        ...view, cars: isMobile ? view.cars : [], savedAt: isMobile ? view.savedAt : 0,
        scroll: window.scrollY,
      } }, '')
    }
    if (!isLoading && !error && loadedFilters === filtersKey) rememberCatalog()
    window.addEventListener('pagehide', rememberCatalog)
    return () => window.removeEventListener('pagehide', rememberCatalog)
  }, [page, isMobile, isLoading, error, loadedFilters, filtersKey])
  useLayoutEffect(() => () => {
    lastCatalog = { ...snapshot.current, scroll: window.scrollY }
  }, [])
  useEffect(() => {
    const scroll = cached.current?.scroll
    if (!scroll) return
    const frame = requestAnimationFrame(() => window.scrollTo({ top: scroll, behavior: 'instant' }))
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    function resize(event) {
      setIsMobile(event.matches)
      setPage(1)
    }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])

  useEffect(() => {
    if (location.search === previousSearch.current) return
    previousSearch.current = location.search
    const params = new URLSearchParams(location.search)
    const nextSearch = params.get('search') || ''
    setSearchQuery(nextSearch)
    setBrandFilter(params.get('brand') || 'All')
    setScaleFilter(params.get('scale') || 'All')
    setAvailability(catalogAvailability(params))
    setOrderType(catalogOrderType(params))
    setSort(catalogSort(params))
    setPage(1)
  }, [location.search])

  const loadBrands = useCallback(() => {
    if (brandsRequest.current) return;
    brandsRequest.current = getBrandDirectory()
      .then(data => setBackendBrands(data || []))
      .catch(() => { brandsRequest.current = null });
  }, [])
  useEffect(() => { if (showOpening) loadBrands() }, [showOpening, loadBrands])

  useEffect(() => {
    if (cached.current?.filtersKey === filtersKey && cached.current.page === page && cached.current.mobile === isMobile && retry === 0) return
    cached.current = null
    const controller = new AbortController()
    async function load() {
      setIsLoading(true)
      setError('')

      try {
        const params = {
          page,
          paginated: true,
          throwOnError: true,
          brand: brandFilter !== 'All' ? brandFilter : undefined,
          scale: scaleFilter !== 'All' ? scaleFilter : undefined,
          search: searchQuery || undefined,
          inStock: orderType === 'in-stock' ? true : undefined,
          preBooking: orderType === 'pre-order' ? true : undefined,
          soldOut: availability === 'sold-out' ? true : undefined,
          sort: sort === 'newest' ? undefined : sort,
          signal: controller.signal
        }
        const carData = await getCars(params)

        if (controller.signal.aborted) return
        if (page > (carData.totalPages || 1)) {
          setPage(carData.totalPages || 1)
          return
        }
        loadedAt.current = Date.now()

        const rawProducts = (carData.products || []).map(p => ({
          ...p,
          price: p.sellingPrice ?? p.price,
          lane: p.lane ?? p.grade ?? p.manufacturer,
        }))

        setCars(previous => {
          if (!isMobile || page === 1) return rawProducts
          const loaded = new Set(previous.map(product => product.id))
          return [...previous, ...rawProducts.filter(product => !loaded.has(product.id))]
        })

        setTotalPages(carData.totalPages || 1)
        setTotalItems(carData.total || 0)
      } catch (err) {
        if (err?.name === 'AbortError') return
        setError("We could not load the models. Please check your connection and try again.")
        logError(err.message || 'Catalog Load Failed', err.stack);
      } finally {
        if (!controller.signal.aborted) {
          setLoadedFilters(filtersKey)
          setIsLoading(false)
        }
      }
    }
    load()
    return () => controller.abort()
  }, [page, brandFilter, scaleFilter, searchQuery, availability, orderType, sort, isMobile, retry, filtersKey])

  function changePage(nextPage) {
    setPage(nextPage)
    catalog.current?.focus()
    catalog.current?.scrollIntoView({ block: 'start' })
  }

  function loadMore() {
    if (isLoading) return
    const end = catalogEnd.current
    const pager = mobilePager.current
    if (end && pager && end.getBoundingClientRect().top < pager.getBoundingClientRect().top - 8) {
      end.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    if (error) setRetry(value => value + 1)
    else setPage(current => current === page ? current + 1 : current)
  }

  const clearTextSearch = () => {
    const params = new URLSearchParams(location.search);
    params.delete('search');
    setSearchQuery(''); setPage(1);
    previousSearch.current = params.toString() ? `?${params}` : '';
    navigate({ pathname: location.pathname, search: previousSearch.current }, { replace: true });
  };
  const handleResetFilters = () => {
    if (location.search) navigate(location.pathname, { replace: true });
    setBrandFilter('All');
    setScaleFilter('All');
    setAvailability('available');
    setOrderType('all');
    setSort('newest');
    setSearchQuery('');
    setPage(1);
  };
  const applied = [
    searchQuery && [`Search: ${searchQuery}`, clearTextSearch],
    orderType !== 'all' && [orderType === 'pre-order' ? 'Pre-orders' : 'In stock', () => setOrderType('all')],
    brandFilter !== 'All' && [brandFilter, () => setBrandFilter('All')],
    scaleFilter !== 'All' && [scaleFilter, () => setScaleFilter('All')],
    sort !== 'newest' && [sort === 'price-asc' ? 'Price: low to high' : 'Price: high to low', () => setSort('newest')],
    availability === 'sold-out' && ['Sold-out models only', () => setAvailability('available')],
  ].filter(Boolean)

  return (
    <div className={`shop-page garage-storefront shop-floor shop-warm min-h-[100svh] pt-16${season ? ' festive-shop' : ''}`}>
      {showOpening && season && <Snowfall />}
      <Navigation shopFloor />
      <main ref={catalog} id="catalog" tabIndex={-1} className={`scroll-mt-20${cartCount ? ' catalog-cart-visible' : ''}`}>
        {cartCount > 0 && <Link to="/cart" data-analytics-action="view_cart" className="catalog-cart-dock shop-primary lg:hidden">
          <ShoppingBag size={18} aria-hidden="true" />
          <span>View cart</span>
          <span className="ml-auto">{cartCount} {cartCount === 1 ? 'model' : 'models'}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>}
        <div className="catalog-desktop-layout mx-auto max-w-7xl px-4 sm:px-6">
        {showOpening ? <div className="catalog-layout-hero pt-4" data-season={season}>
          {season ? <HolidayHero key={season} season={season} /> : <CatalogHero />}
          <BrandRail brands={backendBrands} />
        </div> : <h1 className="sr-only">Diecast models</h1>}
      <CommandBar
        filters={{ brand: brandFilter, scale: scaleFilter, availability, sort }}
        orderType={orderType}
        onOrderType={value => { setOrderType(value); setPage(1) }}
        onApply={value => {
          setBrandFilter(value.brand)
          setScaleFilter(value.scale)
          setAvailability(value.availability)
          setSort(value.sort)
          setPage(1)
        }}
        brands={backendBrands}
        onOpenBrands={loadBrands}
        search={searchQuery}
        totalItems={totalItems}
        updatingResults={updatingResults}
        onClear={handleResetFilters}
      />

      {/* ── Grid Container ── */}
      <div className={`catalog-layout-results pt-4 sm:pt-6 ${showMobilePager ? 'pb-3' : 'pb-10'}`} aria-busy={isLoading}>
        <div className="catalog-desktop-heading">
          <h2>{searchQuery ? `Results for “${searchQuery}”` : 'Latest models'}</h2>
          <p role="status">{updatingResults ? 'Updating results…' : `${totalItems} ${totalItems === 1 ? 'model' : 'models'}`}</p>
        </div>
        {applied.length > 0 && <ul aria-label="Applied filters" className="mb-3 flex flex-wrap gap-2">
          {applied.map(([label, remove], index) => <li key={`${index}-${label}`}>
            <button type="button" aria-label={`Remove ${label} filter`} onClick={() => { remove(); setPage(1) }}
              className="shop-secondary min-h-11 max-w-[85vw] gap-1.5 px-3 text-sm">
              <span className="truncate">{label}</span><X size={14} className="shrink-0" aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
        {error && (!isMobile || page === 1 || !cars.length) ? (
          <div className="text-center py-20">
            <div className="garage-empty inline-block max-w-lg rounded-xl p-6">
              <h3 className="mb-1 font-semibold">The models could not be loaded</h3>
              <p className="text-sm text-[var(--shop-muted)]">{error}</p>
              <button onClick={() => setRetry(value => value + 1)} className="shop-primary mt-4">
                Try again
              </button>
            </div>
          </div>
        ) : filterLoading ? (
          <MarketplaceGridSkeleton />
        ) : pageLoading ? (
          <PageLoader label="Loading models…" />
        ) : cars.length === 0 ? (
          <div className="garage-empty mx-auto max-w-xl space-y-4 rounded-xl p-8 text-center">
            <h3 className="font-semibold">No models found</h3>
            <p className="text-sm text-[var(--shop-muted)]">
              Try a different search or clear the filters.
            </p>
            <button
              onClick={handleResetFilters}
              className="shop-primary"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {christmas && !applied.length && <TreeRun />}
            <div className={christmas ? 'shop-grid winter-grid' : 'shop-grid'}>
              {cars.map(car => <ShopProductCard key={car.id} product={car} />)}
            </div>

            {/* Pagination Controls */}
            {!isMobile && totalPages > 1 && (
              <nav aria-label="Catalog pages" className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-[var(--shop-border)] pt-5">
                <button
                  disabled={isLoading || page === 1}
                  onClick={() => changePage(page - 1)}
                  className="shop-field px-3 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="px-4 text-sm text-[var(--shop-muted)]">
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong>
                </span>
                <button
                  disabled={isLoading || page === totalPages}
                  onClick={() => changePage(page + 1)}
                  className="shop-field px-3 disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </div>
        </div>
      </main>
      {showMobilePager && <>
        <div ref={catalogEnd} className="scroll-mt-[calc(4rem+env(safe-area-inset-top))]" aria-hidden="true" />
        <div ref={mobilePager} className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-30 flex flex-col items-center gap-1 border-b border-[var(--shop-border)] bg-[var(--shop-surface)] px-4 py-2">
          {error && <p role="status" className="text-sm text-[var(--shop-muted)]">More models couldn’t be loaded.</p>}
          <button type="button" className="shop-secondary min-h-11 gap-2 px-4" onClick={loadMore} disabled={isLoading} aria-live="polite">
            {isLoading && <span className="shop-loading__spinner" aria-hidden="true" />}
            {isLoading ? 'Loading more models…' : error ? 'Retry loading models' : 'Load more models'}
          </button>
        </div>
      </>}
      <Footer />
    </div>
  )
}
