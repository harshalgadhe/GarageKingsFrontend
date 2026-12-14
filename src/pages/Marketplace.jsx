import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { getCars, getBrands } from '../lib/db'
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

function catalogOrderType(params) {
  const value = params.get('orderType') || params.get('availability')
  return value === 'in-stock' || value === 'pre-order' ? value : 'all'
}

export default function Marketplace() {
  const cartCount = useSyncExternalStore(subscribeCart, countCartModels)
  const [cars, setCars] = useState([])
  const [backendBrands, setBackendBrands] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadedFilters, setLoadedFilters] = useState(null)
  const [error, setError] = useState('')
  const initialSearch = new URLSearchParams(window.location.search).get('search') || ''
  const [searchQuery, setSearchQuery] = useState(initialSearch)
  
  // Pagination & Filtering States
  const [page, setPage] = useState(1)
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  const [retry, setRetry] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [brandFilter, setBrandFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('brand') || 'All';
  })
  const [scaleFilter, setScaleFilter] = useState(() => new URLSearchParams(window.location.search).get('scale') || 'All')
  const [availability, setAvailability] = useState(() => new URLSearchParams(window.location.search).get('availability') === 'sold-out' ? 'sold-out' : 'available')
  const [orderType, setOrderType] = useState(() => catalogOrderType(new URLSearchParams(window.location.search)))
  const [sort, setSort] = useState('newest')

  const brandsRequest = useRef(null)
  const catalog = useRef(null)
  const sentinel = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const filtersKey = JSON.stringify([brandFilter, scaleFilter, searchQuery, availability, orderType, sort])
  const filterLoading = loadedFilters !== null && loadedFilters !== filtersKey
  const pageLoading = isLoading && (!isMobile || page === 1)
  const updatingResults = pageLoading || filterLoading
  const showOpening = (page === 1 || isMobile) && !searchQuery && brandFilter === 'All'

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
    const params = new URLSearchParams(location.search)
    const nextSearch = params.get('search') || ''
    setSearchQuery(nextSearch)
    setBrandFilter(params.get('brand') || 'All')
    setScaleFilter(params.get('scale') || 'All')
    setAvailability(params.get('availability') === 'sold-out' ? 'sold-out' : 'available')
    setOrderType(catalogOrderType(params))
    setSort('newest')
    setPage(1)
  }, [location.search])

  function loadBrands() {
    if (brandsRequest.current) return;
    brandsRequest.current = getBrands(false, { directory: true })
      .then(data => setBackendBrands(data || []))
      .catch(() => { brandsRequest.current = null });
  }

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setIsLoading(true)
      setError('')

      try {
        const params = {
          page,
          limit: 12,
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

  useEffect(() => {
    if (!isMobile || isLoading || error || page >= totalPages || !sentinel.current || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPage(current => current === page ? current + 1 : current)
    }, { rootMargin: '0px 0px 160px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [isMobile, isLoading, error, page, totalPages])

  function changePage(nextPage) {
    setPage(nextPage)
    catalog.current?.focus()
    catalog.current?.scrollIntoView({ block: 'start' })
  }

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

  return (
    <div className="shop-page garage-storefront shop-floor shop-warm min-h-[100svh] pt-16">
      <Navigation shopFloor />
      <main ref={catalog} id="catalog" tabIndex={-1} className={`scroll-mt-20${cartCount ? ' catalog-cart-visible' : ''}`}>
        {cartCount > 0 && <Link to="/cart" data-analytics-action="view_cart" className="catalog-cart-dock shop-primary lg:hidden">
          <ShoppingBag size={18} aria-hidden="true" />
          <span>View cart</span>
          <span className="ml-auto">{cartCount} {cartCount === 1 ? 'model' : 'models'}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>}
        {showOpening ? <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <section className="catalog-opening" aria-labelledby="catalog-intro">
            <img src="/collector-picks-hero.webp" alt="" width="1200" height="600" fetchPriority="high" />
            <div className="catalog-opening__copy">
              <div><h1 id="catalog-intro">Build your garage</h1><p>Collect now. Ship models together later.</p></div>
              <Link to="/collections" className="shop-secondary" data-analytics-action="all_collector_picks">Collector Picks <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
          </section>
          <BrandRail />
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
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 sm:pt-6" aria-busy={isLoading}>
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
            <div className="shop-grid">
              {cars.map(car => <ShopProductCard key={car.id} product={car} />)}
            </div>

            {/* Pagination Controls */}
            {isMobile && (page < totalPages || isLoading || error) && (
              <div ref={sentinel} className="mt-6 flex flex-col items-center gap-2 text-sm">
                {error && <p role="status">More models could not be loaded.</p>}
                {isLoading ? <div className="flex min-h-11 items-center gap-2" role="status"><span className="shop-loading__spinner" aria-hidden="true" /> Loading more models…</div> : <button type="button" className="shop-field px-4"
                  onClick={() => error ? setRetry(value => value + 1) : setPage(current => current === page ? current + 1 : current)}>
                  {error ? 'Retry loading models' : 'Load more models'}
                </button>}
              </div>
            )}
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
      </main>
      <Footer />
    </div>
  )
}
