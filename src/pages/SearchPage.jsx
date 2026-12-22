import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import ModelThumbnail from '../components/account/ModelThumbnail'
import CommandBar, { defaultCatalogFilters } from '../components/common/CommandBar'
import { getCars, getRecommendations } from '../lib/db'
import { getCurrentUser } from '../lib/auth'
import { featuredBrands, brandLogo, brandSlug, getBrandDirectory } from '../lib/featuredBrands'
import { readRecentlyViewed } from '../lib/recentlyViewed'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const priceLabel = value => money.format(value).replace(/\.00$/, '')

function ModelLinks({ models, compact = false, showPrice = false }) {
  return <ul className={`catalog-search__list${compact ? ' catalog-search__list--recent' : ''}${showPrice ? ' catalog-search__list--results' : ''}`}>
    {models.map(model => {
      const preorder = model.isPrebook || model.status === 'Pre-Order'
      const soldOut = model.isSoldOut || Number(model.availableStock ?? model.stock) <= 0
      const price = Number(model.price ?? model.sellingPrice)
      const deposit = Number(model.deposit ?? model.poAmount ?? model.prebookDepositAmount)
      return <li key={model.id}>
        <Link to={`/product/${encodeURIComponent(model.id)}`} title={model.name}>
          <ModelThumbnail item={model} />
          {showPrice ? <div className="min-w-0">
            <span className="block font-semibold">{model.name}</span>
            <span className="mt-1 block text-xs text-[var(--shop-muted)]">{soldOut ? 'Sold out' : preorder ? 'Pre-order' : 'In stock'}</span>
            {price > 0 && <span className="mt-1 block text-sm font-semibold">
              {preorder && !soldOut && deposit > 0 && deposit <= price ? `${priceLabel(deposit)} deposit today` : priceLabel(price)}
            </span>}
          </div> : <span>{model.name}</span>}
        </Link>
      </li>
    })}
  </ul>
}

export default function SearchPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [query, setQuery] = useState('')
  const [recent] = useState(readRecentlyViewed)
  const [matches, setMatches] = useState(null)
  const [picks, setPicks] = useState([])
  const [filters, setFilters] = useState(defaultCatalogFilters)
  const [orderType, setOrderType] = useState('all')
  const [brands, setBrands] = useState([])
  const brandsRequest = useRef(null)
  const term = query.trim()
  const { brand, scale, sort, availability } = filters
  const requestKey = JSON.stringify([term, brand, scale, sort, availability, orderType])
  const loadBrands = useCallback(() => {
    if (brandsRequest.current) return
    brandsRequest.current = getBrandDirectory().then(setBrands).catch(() => { brandsRequest.current = null })
  }, [])

  useEffect(() => { if (!term) loadBrands() }, [term, loadBrands])
  const shortcuts = featuredBrands.filter(name =>
    brands.some(item => item.slug === brandSlug(name)))

  useEffect(() => {
    const controller = new AbortController()
    getRecommendations(Boolean(getCurrentUser()), controller.signal)
      .then(products => {
        if (!controller.signal.aborted) setPicks(products.filter(product => product.reason !== 'collector').slice(0, 3))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!term) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      getCars({
        search: term, limit: 6, page: 1, paginated: true, signal: controller.signal, throwOnError: true,
        brand: brand === 'All' ? undefined : brand, scale: scale === 'All' ? undefined : scale,
        sort: sort === 'newest' ? undefined : sort, soldOut: availability === 'sold-out',
        inStock: orderType === 'in-stock' ? true : undefined, preBooking: orderType === 'pre-order' ? true : undefined,
      })
        .then(result => {
          if (!controller.signal.aborted) setMatches({ key: requestKey, items: result.products, total: result.total })
        })
        .catch(() => { if (!controller.signal.aborted) setMatches({ key: requestKey, error: true }) })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [term, brand, scale, sort, availability, orderType, requestKey])

  function fullResultsUrl() {
    const params = new URLSearchParams({ search: term })
    if (brand !== 'All') params.set('brand', brand)
    if (scale !== 'All') params.set('scale', scale)
    if (sort !== 'newest') params.set('sort', sort)
    if (availability !== 'available') params.set('availability', 'sold-out')
    if (orderType !== 'all') params.set('orderType', orderType)
    return `/marketplace?${params}`
  }

  function submit(event) {
    event.preventDefault()
    if (term) navigate(fullResultsUrl())
  }

  return <div className="shop-page shop-floor shop-warm flex min-h-[100svh] flex-col pt-16">
    <Navigation shopFloor searchField={{ query, setQuery, submit, autoFocus: state?.focusSearch === true }} />
    <main className="shop-wrap catalog-search-page dock-aware-content flex-1 pb-10">
      <h1 className="sr-only">Search models</h1>
      {term && <div className="catalog-search-layout"><CommandBar searchMode filters={filters} orderType={orderType} onOrderType={setOrderType}
        onApply={setFilters} brands={brands} onOpenBrands={loadBrands}
        onClear={() => { setFilters(defaultCatalogFilters); setOrderType('all') }} />
      <section className="catalog-search__group" aria-labelledby="matching-models">
        <h2 id="matching-models">Matching models</h2>
        {matches?.key !== requestKey ? <p role="status">Searching…</p>
          : matches.error ? <p role="status">Search is temporarily unavailable. Try again in a moment.</p>
          : matches.items.length ? <>
            <p className="mb-3 text-sm text-[var(--shop-muted)]" role="status">
              {matches.total > matches.items.length
                ? `Showing ${matches.items.length} of ${matches.total.toLocaleString()} models`
                : `${matches.items.length} ${matches.items.length === 1 ? 'model' : 'models'}`}
            </p>
            <ModelLinks models={matches.items} showPrice />
            {matches.total > matches.items.length && <Link to={fullResultsUrl()} className="shop-primary mt-4 w-full sm:w-fit">
              Show all {matches.total.toLocaleString()} models <ArrowRight size={16} aria-hidden="true" />
            </Link>}
          </>
          : <p role="status">No models match your search.</p>}
      </section></div>}
      {!term && <>
        {recent.length > 0 && <section className="catalog-search__group" aria-labelledby="recent-search-heading"><h2 id="recent-search-heading">Recently viewed</h2><ModelLinks models={recent} compact /></section>}
        {shortcuts.length > 0 && <section className="catalog-search__group" aria-labelledby="search-brands-heading">
          <div className="catalog-search__section-head">
            <h2 id="search-brands-heading">Browse by brand</h2>
            <Link className="shop-secondary" to="/brands">More brands <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
          <ul className="catalog-search__brands">{shortcuts.map(name => <li key={name}>
            <Link to={`/brands/${brandSlug(name)}`}>
              <img src={brandLogo(name)} alt="" width="88" height="48" decoding="async" />
              <span>{name}</span>
            </Link>
          </li>)}</ul>
        </section>}
        {picks.length > 0 && <section className="catalog-search__group"><h2>{picks[0].reason === 'personal' ? 'Picked for your Garage' : 'Discover models'}</h2><ModelLinks models={picks} /></section>}
      </>}
    </main>
    <Footer />
  </div>
}
