import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { getCars, getBrands, getCollectorPicks } from '../lib/db'
import { logError } from '../lib/telemetry'
import Navigation from '../components/Navigation'
import { Link, useLocation } from 'react-router-dom'
import Footer from '../components/Footer'
import { MarketplaceGridSkeleton } from '../components/Skeletons'
import ShopProductCard from '../components/common/ShopProductCard'
import CommandBar from '../components/common/CommandBar'
import { countCartModels, subscribeCart } from '../lib/cart'

export default function Marketplace() {
  const cartCount = useSyncExternalStore(subscribeCart, countCartModels)
  const [cars, setCars] = useState([])
  const [backendBrands, setBackendBrands] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const initialSearch = new URLSearchParams(window.location.search).get('search') || ''
  const [searchQuery, setSearchQuery] = useState(initialSearch)
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch)
  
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
  const [inStockOnly, setInStockOnly] = useState(() => new URLSearchParams(window.location.search).get('availability') === 'in-stock')
  const [preBookingOnly, setPreBookingOnly] = useState(() => new URLSearchParams(window.location.search).get('availability') === 'pre-order')

  const brandsRequest = useRef(null)
  const catalog = useRef(null)
  const picksSection = useRef(null)
  const cartDock = useRef(null)
  const [dockOverlapsPicks, setDockOverlapsPicks] = useState(false)
  const sentinel = useRef(null)

  const location = useLocation()
  const desktopGrid = '(min-width: 1024px)'
  const [firstRowSize, setFirstRowSize] = useState(() => window.matchMedia(desktopGrid).matches ? 3 : 2)
  useEffect(() => {
    const media = window.matchMedia(desktopGrid)
    const update = () => setFirstRowSize(media.matches ? 3 : 2)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [desktopGrid])
  const [collectorPicks, setCollectorPicks] = useState([])
  const browsingAll = !searchQuery.trim() && brandFilter === 'All' && scaleFilter === 'All' && !inStockOnly && !preBookingOnly

  const updatingResults = (page === 1 && isLoading) || searchQuery.trim() !== debouncedSearch
  const showPicks = browsingAll && !updatingResults && collectorPicks.length > 0
  useEffect(() => {
    const section = picksSection.current
    const dock = cartDock.current
    if (!showPicks || !cartCount || !section || !dock) return
    let frame = 0
    function measure() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const picks = section.getBoundingClientRect()
        const bar = dock.getBoundingClientRect()
        setDockOverlapsPicks(bar.height > 0 && picks.top < bar.bottom && picks.bottom > bar.top)
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(section)
    observer.observe(catalog.current)
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [showPicks, cartCount])

  useEffect(() => {
    let active = true
    getCollectorPicks().then(({ products }) => {
      if (active) setCollectorPicks(products.slice(0, 6))
    }).catch(() => {
      // The catalog remains available if the featured collection fails to load.
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (location.hash === '#marketplace-search-input') {
      const field = document.getElementById('marketplace-search-input')
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'start' })
    }
  }, [location.key, location.hash])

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
    setDebouncedSearch(nextSearch)
    setBrandFilter(params.get('brand') || 'All')
    setScaleFilter(params.get('scale') || 'All')
    setInStockOnly(params.get('availability') === 'in-stock')
    setPreBookingOnly(params.get('availability') === 'pre-order')
    setPage(1)
  }, [location.search])

  function loadBrands() {
    if (brandsRequest.current) return;
    brandsRequest.current = getBrands()
      .then(data => setBackendBrands(data || []))
      .catch(() => { brandsRequest.current = null });
  }

  // Debounce search
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed === debouncedSearch) return
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed)
      setPage(1)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchQuery, debouncedSearch])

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
          search: debouncedSearch || undefined,
          inStock: inStockOnly ? true : undefined,
          preBooking: preBookingOnly ? true : undefined,
          signal: controller.signal
        }
        const carData = await getCars(params)

        if (controller.signal.aborted) return

        const rawProducts = (carData.products || []).map(p => ({
          ...p,
          price: p.sellingPrice ?? p.price,
          lane: p.lane ?? p.grade ?? p.manufacturer,
        }))

        // Helper to push sold out items to the end of the list
        const sortSoldOutLast = (list) => {
          return list.slice().sort((a, b) => {
            const soldOut = (product) => {
              const state = String(product.availabilityState || '').trim().toUpperCase();
              const explicitlySoldOut = product.isSoldOut === true || String(product.isSoldOut).toLowerCase() === 'true';
              const hasStockFigure = product.availableStock != null || product.stock != null || product.totalStock != null;
              const available = product.availableStock != null
                ? Number(product.availableStock)
                : product.stock != null
                  ? Number(product.stock)
                  : Number(product.totalStock || 0) - Number(product.soldStock || 0) - Number(product.lockedStock || 0);
              return state === 'OUT_OF_STOCK' || state === 'SOLD_OUT' || explicitlySoldOut || (hasStockFigure && available <= 0);
            };
            const aSoldOut = soldOut(a);
            const bSoldOut = soldOut(b);

            if (aSoldOut && !bSoldOut) return 1;
            if (!aSoldOut && bSoldOut) return -1;
            return 0;
          });
        };

        const nextProducts = sortSoldOutLast(rawProducts)
        setCars(previous => {
          if (!isMobile || page === 1) return nextProducts
          const loaded = new Set(previous.map(product => product.id))
          return [...previous, ...nextProducts.filter(product => !loaded.has(product.id))]
        })

        setTotalPages(carData.totalPages || 1)
        setTotalItems(carData.total || 0)
      } catch (err) {
        if (err?.name === 'AbortError') return
        setError("We could not load the models. Please check your connection and try again.")
        logError(err.message || 'Catalog Load Failed', err.stack);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }
    load()
    return () => controller.abort()
  }, [page, brandFilter, scaleFilter, debouncedSearch, inStockOnly, preBookingOnly, isMobile, retry])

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
    setBrandFilter('All');
    setScaleFilter('All');
    setInStockOnly(false);
    setPreBookingOnly(false);
    setSearchQuery('');
    setDebouncedSearch('');
    setPage(1);
  };

  return (
    <div className="shop-page garage-storefront shop-floor shop-warm min-h-[100svh] pt-16">
      <Navigation shopFloor />
      <main ref={catalog} id="catalog" tabIndex={-1} className={`scroll-mt-20${cartCount ? ' catalog-cart-visible' : ''}`}>
        {cartCount > 0 && <Link ref={cartDock} to="/cart" data-over-picks={showPicks && dockOverlapsPicks} className="catalog-cart-dock shop-primary lg:hidden">
          <ShoppingBag size={18} aria-hidden="true" />
          <span>View cart</span>
          <span className="ml-auto">{cartCount} {cartCount === 1 ? 'model' : 'models'}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>}
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
          <h1 className="shop-heading">Diecast models</h1>
        </div>
      <CommandBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        brandFilter={brandFilter}
        setBrandFilter={value => { setPage(1); setBrandFilter(value) }}
        scaleFilter={scaleFilter}
        setScaleFilter={value => { setPage(1); setScaleFilter(value) }}
        inStockOnly={inStockOnly}
        preBookingOnly={preBookingOnly}
        setAvailability={value => { setPage(1); setInStockOnly(value === 'stock'); setPreBookingOnly(value === 'preorder') }}
        backendBrands={backendBrands}
        onOpenBrands={loadBrands}
        totalItems={totalItems}
        updatingResults={updatingResults}
        onResetFilters={handleResetFilters}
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
        ) : updatingResults ? (
          <MarketplaceGridSkeleton />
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
              {cars.slice(0, firstRowSize).map(car => <ShopProductCard key={car.id} product={car} />)}
              {showPicks && (
                <section ref={picksSection} className="col-span-full my-2 border-y border-[var(--shop-border)] py-3" aria-labelledby="storefront-picks">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 lg:justify-start lg:gap-4">
                    <h2 id="storefront-picks" className="text-xl font-semibold lg:text-2xl">Collector picks</h2>
                    <Link to="/collections" className="storefront-picks__view-all" aria-label="View all Collector Picks">View all <ArrowRight size={15} aria-hidden="true" /></Link>
                  </div>
                  <div className="storefront-picks" role="group" aria-label="Featured models" tabIndex={0}>
                    {collectorPicks.map(product => (
                      <Link key={product.id} to={`/product/${encodeURIComponent(product.id)}`} className="storefront-pick">
                        <span className="storefront-pick__photo">
                          {product.image && <img src={product.image} alt="" loading="lazy" decoding="async" />}
                        </span>
                        <span className="storefront-pick__name">{product.name}</span>
                        {product.collectorNote && <span className="storefront-pick__note-block">
                          <span className="storefront-pick__note-label">Why we picked it</span>
                          <span className="storefront-pick__note">{product.collectorNote}</span>
                        </span>}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              {cars.slice(firstRowSize).map(car => <ShopProductCard key={car.id} product={car} />)}
            </div>

            {/* Pagination Controls */}
            {isMobile && (page < totalPages || isLoading || error) && (
              <div ref={sentinel} className="mt-6 flex flex-col items-center gap-2 text-sm">
                {error && <p role="status">More models could not be loaded.</p>}
                <button type="button" className="shop-field px-4 disabled:opacity-60" disabled={isLoading}
                  onClick={() => error ? setRetry(value => value + 1) : setPage(current => current === page ? current + 1 : current)}>
                  {isLoading ? 'Loading more models…' : error ? 'Retry loading models' : 'Load more models'}
                </button>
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
