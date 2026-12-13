import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { getCars, getBrands, getRecommendations } from '../lib/db'
import { getCurrentUser } from '../lib/auth'
import { logError } from '../lib/telemetry'
import Navigation from '../components/Navigation'
import { Link, useLocation } from 'react-router-dom'
import Footer from '../components/Footer'
import { MarketplaceGridSkeleton } from '../components/Skeletons'
import PageLoader from '../components/PageLoader'
import ShopProductCard from '../components/common/ShopProductCard'
import CommandBar from '../components/common/CommandBar'
import { countCartModels, subscribeCart } from '../lib/cart'
import { readRecentlyViewed } from '../lib/recentlyViewed'
import ModelThumbnail from '../components/account/ModelThumbnail'

const subscribeUser = (notify) => {
  window.addEventListener('gk_user_updated', notify)
  window.addEventListener('storage', notify)
  return () => {
    window.removeEventListener('gk_user_updated', notify)
    window.removeEventListener('storage', notify)
  }
}
const currentShopper = () => getCurrentUser()?.email ?? ''

function catalogOrderType(params) {
  const value = params.get('orderType') || params.get('availability')
  return value === 'in-stock' || value === 'pre-order' ? value : 'all'
}

export default function Marketplace() {
  const [recentlyViewed] = useState(readRecentlyViewed)
  const shopper = useSyncExternalStore(subscribeUser, currentShopper)
  const cartCount = useSyncExternalStore(subscribeCart, countCartModels)
  const [cars, setCars] = useState([])
  const [backendBrands, setBackendBrands] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadedFilters, setLoadedFilters] = useState(null)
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
  const [availability, setAvailability] = useState(() => new URLSearchParams(window.location.search).get('availability') === 'sold-out' ? 'sold-out' : 'available')
  const [orderType, setOrderType] = useState(() => catalogOrderType(new URLSearchParams(window.location.search)))
  const [sort, setSort] = useState('newest')

  const brandsRequest = useRef(null)
  const catalog = useRef(null)
  const storefront = useRef(null)
  const picksSection = useRef(null)
  const cartDock = useRef(null)
  const [dockOverlapsPicks, setDockOverlapsPicks] = useState(false)
  const sentinel = useRef(null)

  const location = useLocation()
  const firstRowSize = isMobile ? 1 : 3
  const recentRowPosition = firstRowSize * 2
  const [recommendations, setRecommendations] = useState(null)
  const browsingAll = !searchQuery.trim() && brandFilter === 'All' && scaleFilter === 'All' && availability === 'available' && orderType === 'all' && sort === 'newest'

  const filtersKey = JSON.stringify([brandFilter, scaleFilter, debouncedSearch, availability, orderType, sort])
  const filterLoading = loadedFilters !== null && (loadedFilters !== filtersKey || searchQuery.trim() !== debouncedSearch)
  const pageLoading = isLoading && (!isMobile || page === 1)
  const updatingResults = pageLoading || filterLoading
  // Mobile appends results, so the first page stays mounted when more models load.
  const visiblePicks = recommendations?.shopper === shopper ? recommendations.products : []
  const shelfReason = visiblePicks[0]?.reason
  const shelfTitle = { personal: 'Picked for your Garage', popular: 'Popular now', exclusive: 'Discover models' }[shelfReason] || 'Collector Picks'
  const showPicks = (page === 1 || isMobile) && browsingAll && !updatingResults && visiblePicks.length > 0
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
    if (loadedFilters === null || !browsingAll || recommendations?.shopper === shopper) return
    const controller = new AbortController()
    getRecommendations(Boolean(shopper), controller.signal)
      .then(products => {
        if (!controller.signal.aborted) setRecommendations({ shopper, products })
      })
      .catch(() => {
        if (!controller.signal.aborted) setRecommendations({ shopper, products: [] })
      })
    return () => controller.abort()
  }, [loadedFilters, browsingAll, shopper, recommendations])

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
    setAvailability(params.get('availability') === 'sold-out' ? 'sold-out' : 'available')
    setOrderType(catalogOrderType(params))
    setSort('newest')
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
  }, [page, brandFilter, scaleFilter, debouncedSearch, availability, orderType, sort, isMobile, retry, filtersKey])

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
    setAvailability('available');
    setOrderType('all');
    setSort('newest');
    setSearchQuery('');
    setDebouncedSearch('');
    setPage(1);
  };

  return (
    <div ref={storefront} className="shop-page garage-storefront shop-floor shop-warm min-h-[100svh] pt-16">
      <Navigation shopFloor />
      <main ref={catalog} id="catalog" tabIndex={-1} className={`scroll-mt-20${cartCount ? ' catalog-cart-visible' : ''}`}>
        {cartCount > 0 && <Link ref={cartDock} to="/cart" data-analytics-action="view_cart" data-over-picks={showPicks && dockOverlapsPicks} className="catalog-cart-dock shop-primary lg:hidden">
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
        availability={availability}
        setAvailability={value => { setPage(1); setAvailability(value) }}
        orderType={orderType}
        setOrderType={value => { setPage(1); setOrderType(value) }}
        sort={sort}
        setSort={value => { setPage(1); setSort(value) }}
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
              {cars.slice(0, firstRowSize).map(car => <ShopProductCard key={car.id} product={car} />)}
              {showPicks && (
                <section ref={picksSection} className="col-span-full my-2 border-y border-[var(--shop-border)] py-3" aria-labelledby="storefront-picks">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 lg:justify-start lg:gap-4">
                    <h2 id="storefront-picks" className="text-xl font-semibold lg:text-2xl">{shelfTitle}</h2>
                    <Link to="/collections" className="storefront-picks__view-all" aria-label="View all Collector Picks" data-analytics-action="all_collector_picks">{shelfTitle === 'Collector Picks' ? 'View all' : 'Collector Picks'} <ArrowRight size={15} aria-hidden="true" /></Link>
                  </div>
                  <div className="storefront-picks" role="group" aria-label="Featured models" tabIndex={0}>
                    {visiblePicks.map(product => (
                      <Link key={product.id} to={`/product/${encodeURIComponent(product.id)}`} className="storefront-pick" data-analytics-action={product.reason === 'collector' ? 'collector_pick' : 'recommendation'}>
                        <span className="storefront-pick__photo">
                          {product.image && <>
                            <img className="shop-photo-fill" src={product.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                            <img className="shop-photo-image" src={product.image} alt="" loading="lazy" decoding="async" />
                          </>}
                        </span>
                        <span className="storefront-pick__name">{product.name}</span>
                        {product.reason === 'exclusive' && <span className="mt-1 text-xs text-[var(--shop-muted)]">Exclusive</span>}
                        {product.collectorNote && <span className="storefront-pick__note-block">
                          <span className="storefront-pick__note-label">Why we picked it</span>
                          <span className="storefront-pick__note">{product.collectorNote}</span>
                        </span>}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              {cars.slice(firstRowSize, recentRowPosition).map(car => <ShopProductCard key={car.id} product={car} />)}
              {browsingAll && (page === 1 || isMobile) && recentlyViewed.length > 0 && (
                <section className="col-span-full my-2 border-y border-[var(--shop-border)] py-3" aria-labelledby="recent-models-heading">
                  <h2 id="recent-models-heading" className="mb-2 text-lg font-semibold">Recently viewed</h2>
                  <ul className="flex snap-x gap-2 overflow-x-auto pb-2">
                    {recentlyViewed.map(model => <li key={model.id} className="w-44 shrink-0 snap-start">
                      <Link to={`/product/${encodeURIComponent(model.id)}`} className="flex h-full items-center gap-2 rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-2 hover:border-[var(--shop-accent)]">
                        <ModelThumbnail item={model} />
                        <span className="line-clamp-2 break-words text-sm font-semibold [overflow-wrap:anywhere]">{model.name}</span>
                      </Link>
                    </li>)}
                  </ul>
                </section>
              )}
              {cars.slice(recentRowPosition).map(car => <ShopProductCard key={car.id} product={car} />)}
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
