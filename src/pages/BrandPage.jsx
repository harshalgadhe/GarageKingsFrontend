import { useEffect, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import ShopProductCard from '../components/common/ShopProductCard'
import { MarketplaceGridSkeleton } from '../components/Skeletons'
import PageLoader from '../components/PageLoader'
import { getBrands, getCars } from '../lib/db'
import { buildBrandTheme } from '../data/brandThemes'

export default function BrandPage() {
  const { slug } = useParams()
  const [params, setParams] = useSearchParams()
  const [theme, setTheme] = useState(null)
  const [brandLoading, setBrandLoading] = useState(true)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadedFilters, setLoadedFilters] = useState(null)
  const [searchQuery, setSearchQuery] = useState(() => params.get('search') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(() => params.get('search') || '')
  const [availability, setAvailability] = useState(() => ['stock','prebook'].includes(params.get('availability')) ? params.get('availability') : 'all')
  const [page, setPage] = useState(() => Math.max(1, Math.min(10000, Number.parseInt(params.get('page'),10) || 1)))
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [brandError, setBrandError] = useState(false)
  const [productsError, setProductsError] = useState(false)
  const [retry, setRetry] = useState(0)
  const filtersKey = JSON.stringify([slug, debouncedSearch, availability])
  const filterLoading = loadedFilters?.slug === slug && (loadedFilters.key !== filtersKey || searchQuery.trim() !== debouncedSearch)

  function updateLocation(values, replace = true) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value === '' || value === 'all' || key === 'page' && value === 1) next.delete(key)
      else next.set(key, String(value))
    }
    setParams(next, { replace })
  }
  useEffect(() => {
    setSearchQuery(params.get('search') || '')
    setDebouncedSearch(params.get('search') || '')
    setAvailability(['stock','prebook'].includes(params.get('availability')) ? params.get('availability') : 'all')
    setPage(Math.max(1, Math.min(10000, Number.parseInt(params.get('page'),10) || 1)))
  }, [params, slug])

  useEffect(() => {
    let active = true
    setBrandLoading(true)
    setBrandError(false)
    getBrands(false, { directory: 'all' })
      .then((records) => {
        const record = (Array.isArray(records) ? records : []).find((brand) => brand.slug === slug)
        if (active) setTheme(buildBrandTheme(record))
      })
      .catch(() => { if (active) setBrandError(true) })
      .finally(() => active && setBrandLoading(false))
    return () => { active = false }
  }, [slug, retry])

  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed === debouncedSearch) return
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed)
      setPage(1)
      updateLocation({ search: trimmed, page: 1 })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchQuery, debouncedSearch])

  useEffect(() => {
    if (!theme || brandLoading || brandError) return
    const controller = new AbortController()
    setLoading(true)
    setProductsError(false)
    getCars({
      signal: controller.signal,
      page,
      paginated: true,
      throwOnError: true,
      brand: theme.catalogBrand || theme.name,
      search: debouncedSearch || undefined,
      inStock: availability === 'stock' ? true : undefined,
      preBooking: availability === 'prebook' ? true : undefined,
    })
      .then((result) => {
        if (controller.signal.aborted) return
        setProducts(result?.products || [])
        setTotal(result?.total || 0)
        setTotalPages(result?.totalPages || 1)
      })
      .catch(() => { if (!controller.signal.aborted) setProductsError(true) })
      .finally(() => {
        if (controller.signal.aborted) return
        setLoadedFilters({ slug, key: filtersKey })
        setLoading(false)
      })
    return () => controller.abort()
  }, [theme, brandLoading, brandError, debouncedSearch, availability, page, slug, filtersKey])

  const changeAvailability = (value) => {
    setAvailability(value)
    setPage(1)
    setDebouncedSearch(searchQuery.trim())
    updateLocation({ availability: value, search: searchQuery.trim(), page: 1 })
  }
  const changePage = value => { setPage(value); updateLocation({ page: value }, false) }
  const retryAction = <button type="button" className="shop-secondary mt-3" onClick={() => setRetry(value => value + 1)}>Retry</button>

  return (
    <div className="shop-page shop-floor shop-warm flex min-h-screen flex-col pt-16">
      <Navigation shopFloor />
      <main className="shop-wrap flex-1 pb-12">
        <Link to="/brands" className="shop-back mb-3"><ArrowLeft size={16} aria-hidden="true" /> All brands</Link>
        {brandLoading ? <PageLoader label="Loading brand…" /> : brandError ? (
          <section><h1 className="shop-heading">Could not load brand</h1>{retryAction}</section>
        ) : !theme ? (
          <section><h1 className="shop-heading">Brand unavailable</h1><p className="mt-3 text-[var(--shop-muted)]">Browse all brands to find another collection.</p></section>
        ) : <>
          <header className="mb-6 flex items-center gap-4 border-b border-[var(--shop-border)] pb-5 sm:gap-6">
            {theme.logo && <img src={theme.logo} alt="" className="size-20 shrink-0 rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] object-contain p-2 sm:size-28" />}
            <div className="min-w-0">
              <h1 className="shop-heading">{theme.name}</h1>
              {theme.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--shop-muted)]">{theme.description}</p>}
            </div>
          </header>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <label className="relative block w-full sm:w-72">
              <span className="sr-only">Search {theme.name} models</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-[var(--shop-muted)]" />
              <input type="search" className="shop-field w-full pl-9 pr-3" placeholder="Search models" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
            </label>
            <div aria-label="Collection availability filters" className="flex flex-wrap gap-2">
              {[['all', 'All'], ['stock', 'In stock'], ['prebook', 'Pre-orders']].map(([value, label]) => (
                <button key={value} type="button" aria-pressed={availability === value} onClick={() => changeAvailability(value)} className="shop-availability min-h-11 rounded-full border px-3 text-sm">{label}</button>
              ))}
            </div>
          </div>
          <div aria-busy={loading || filterLoading}>
            {filterLoading ? <MarketplaceGridSkeleton count={6} /> : loading || loadedFilters?.slug !== slug ? <PageLoader label="Loading models…" /> : productsError ? (
              <div><p role="alert">Could not load models. Try again.</p>{retryAction}</div>
            ) : products.length ? <>
              <p className="mb-3 text-sm text-[var(--shop-muted)]">{total} {total === 1 ? 'model' : 'models'}</p>
              <div className="shop-grid shop-brand-grid" data-four-columns={products.length >= 4 && products.length % 4 === 0}>{products.map(product => <ShopProductCard key={product.id} product={product} />)}</div>
            </> : <p role="status" className="text-[var(--shop-muted)]">
              {debouncedSearch || availability !== 'all' ? 'No models match these filters.' : `No ${theme.name} models are available right now.`}
            </p>}
          </div>
          {!productsError && totalPages > 1 && <nav aria-label="Collection pages" className="mt-8 flex items-center justify-center gap-4">
            <button type="button" disabled={loading || page <= 1} onClick={() => changePage(page - 1)} className="shop-field px-3 disabled:opacity-50">Previous</button>
            <span className="text-sm">Page {page} of {totalPages}</span>
            <button type="button" disabled={loading || page >= totalPages} onClick={() => changePage(page + 1)} className="shop-field px-3 disabled:opacity-50">Next</button>
          </nav>}
        </>}
      </main>
      <Footer />
    </div>
  )
}
