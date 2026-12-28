import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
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
const resultPositions = new Map()

function ModelLinks({ models, compact = false, showPrice = false, discovery = false, onOpenModel }) {
  return <ul className={`catalog-search__list${compact ? ' catalog-search__list--recent' : ''}${showPrice ? ' catalog-search__list--results' : ''}${discovery ? ' catalog-search__list--discovery' : ''}`}>
    {models.map(model => {
      const preorder = model.isPrebook || model.status === 'Pre-Order'
      const soldOut = model.isSoldOut || Number(model.availableStock ?? model.stock) <= 0
      const price = Number(model.price ?? model.sellingPrice)
      const deposit = Number(model.deposit ?? model.poAmount ?? model.prebookDepositAmount)
      return <li key={model.id}>
        <Link to={`/product/${encodeURIComponent(model.id)}`} title={model.name} onClick={onOpenModel}>
          <ModelThumbnail item={model} />
          {discovery ? <div className="discovery-card__body">
            <span className="discovery-card__title">{model.name}</span>
            <span className="discovery-card__meta">{[model.brand, soldOut ? 'Sold out' : preorder ? 'Pre-order' : 'In stock'].filter(Boolean).join(' · ')}</span>
            <span className="discovery-card__footer">
              <span>{price > 0 && (preorder && !soldOut && deposit > 0 && deposit <= price ? <>
                <span className="block"><strong>{priceLabel(deposit)}</strong> deposit</span>
                <span className="block"><strong>{priceLabel(price)}</strong> total</span>
              </> : <strong>{priceLabel(price)}</strong>)}</span>
              {preorder && model.customerEta && <span className="discovery-card__eta">Est. arrival<br />{model.customerEta}</span>}
            </span>
          </div> : showPrice ? <div className="min-w-0">
            <span className="block font-semibold">{model.name}</span>
            <span className="mt-1 block text-xs text-[var(--shop-muted)]">{soldOut ? 'Sold out' : preorder ? 'Pre-order' : 'In stock'}</span>
            {price > 0 && <span className="mt-1 block text-sm font-semibold">
              {preorder && !soldOut && deposit > 0 && deposit <= price ? `${priceLabel(price)} total · ${priceLabel(deposit)} deposit` : priceLabel(price)}
            </span>}
            {preorder && model.customerEta && <span className="mt-1 block text-xs">Est. arrival {model.customerEta}</span>}
          </div> : <span>{model.name}</span>}
        </Link>
      </li>
    })}
  </ul>
}

export default function SearchPage() {
  const navigate = useNavigate()
  const { state, key } = useLocation()
  const navigationType = useNavigationType()
  const [params, setParams] = useSearchParams()
  const query = params.get('search') || ''
  const [recent] = useState(readRecentlyViewed)
  const [matches, setMatches] = useState(null)
  const [picks, setPicks] = useState([])
  const sortParam = params.get('sort')
  const filters = {
    brand: params.get('brand') || 'All',
    scale: params.get('scale') || 'All',
    sort: ['price-asc', 'price-desc'].includes(sortParam) ? sortParam : 'newest',
    availability: params.get('availability') === 'sold-out' ? 'sold-out' : 'available',
  }
  const typeParam = params.get('orderType')
  const orderType = ['in-stock', 'pre-order'].includes(typeParam) ? typeParam : 'all'
  const [brands, setBrands] = useState([])
  const brandsRequest = useRef(null)
  const term = query.trim()
  const { brand, scale, sort, availability } = filters
  const requestKey = JSON.stringify([term, brand, scale, sort, availability, orderType])
  function updateSearch(nextQuery, nextFilters = filters, nextType = orderType) {
    const next = new URLSearchParams()
    if (nextQuery) next.set('search', nextQuery)
    for (const [field, value] of Object.entries(nextFilters)) {
      if (value !== defaultCatalogFilters[field]) next.set(field, value)
    }
    if (nextType !== 'all') next.set('orderType', nextType)
    setParams(next, { replace: true })
  }

  function rememberResultPosition(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    resultPositions.clear()
    resultPositions.set(key, window.scrollY)
  }

  useEffect(() => {
    if (navigationType !== 'POP' || matches?.key !== requestKey || !resultPositions.has(key)) return
    const position = resultPositions.get(key)
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: position, behavior: 'instant' })
      resultPositions.delete(key)
    })
    return () => cancelAnimationFrame(frame)
  }, [key, matches, navigationType, requestKey])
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
        search: term, page: 1, paginated: true, signal: controller.signal, throwOnError: true,
        brand: brand === 'All' ? undefined : brand, scale: scale === 'All' ? undefined : scale,
        sort: sort === 'newest' ? undefined : sort, soldOut: availability === 'sold-out',
        inStock: orderType === 'in-stock' ? true : undefined, preBooking: orderType === 'pre-order' ? true : undefined,
      })
        .then(result => {
          if (!controller.signal.aborted) setMatches({ key: requestKey, items: result.products.slice(0, 6), total: result.total })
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
    <Navigation shopFloor searchField={{ query, setQuery: updateSearch, submit, autoFocus: navigationType !== 'POP' && state?.focusSearch === true }} />
    <main className="shop-wrap catalog-search-page dock-aware-content flex-1 pb-10">
      <h1 className="sr-only">Search models</h1>
      {term && <div className="catalog-search-layout"><CommandBar searchMode filters={filters} orderType={orderType} onOrderType={value => updateSearch(query, filters, value)}
        onApply={(value, type) => updateSearch(query, value, type)} brands={brands} onOpenBrands={loadBrands}
        onClear={() => updateSearch(query, defaultCatalogFilters, 'all')} />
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
            <ModelLinks models={matches.items} showPrice onOpenModel={rememberResultPosition} />
            {matches.total > matches.items.length && <Link to={fullResultsUrl()} onClick={rememberResultPosition} className="shop-primary mt-4 w-full sm:w-fit">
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
        {picks.length > 0 && <section className="catalog-search__group"><h2>{picks[0].reason === 'personal' ? 'Picked for your Garage' : 'Discover models'}</h2><ModelLinks models={picks} discovery /></section>}
      </>}
    </main>
    <Footer />
  </div>
}
