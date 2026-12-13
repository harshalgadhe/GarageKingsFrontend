import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import PageLoader from '../components/PageLoader'
import { buildBrandTheme } from '../data/brandThemes'
import { getBrands } from '../lib/db'

export default function BrandsIndex() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true
    getBrands()
      .then((records) => {
        if (active) setBrands((Array.isArray(records) ? records : []).map(buildBrandTheme).filter(Boolean))
      })
      .catch(() => active && setLoadError(true))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const visibleBrands = useMemo(() => {
    const value = query.trim().toLowerCase()
    return brands.filter(brand => brand.productCount > 0 &&
      `${brand.name} ${brand.origin} ${brand.style}`.toLowerCase().includes(value))
      .sort((a, b) => b.inStockCount - a.inStockCount || b.productCount - a.productCount || a.name.localeCompare(b.name))
  }, [brands, query])
  const featured = query.trim() ? null : visibleBrands.find(brand => brand.previewModel?.inStock)?.previewModel

  const searchCollection = (event) => {
    event.preventDefault()
    const match = visibleBrands.find(brand => brand.name.toLowerCase() === query.trim().toLowerCase())
      || (visibleBrands.length === 1 ? visibleBrands[0] : null)
    if (match) navigate(`/brands/${match.slug}`)
  }

  return (
    <div className="shop-page shop-floor shop-warm flex min-h-screen flex-col pt-16">
      <Navigation shopFloor />
      <main className="shop-wrap flex-1 pb-12">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <h1 className="shop-heading">Brands</h1>
          <form onSubmit={searchCollection} className="w-full sm:w-72">
            <label className="relative block">
              <span className="sr-only">Find a brand</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-[var(--shop-muted)]" />
              <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a brand" className="shop-field w-full pl-9 pr-3" />
            </label>
          </form>
        </header>
        {loading && <PageLoader label="Loading brands…" />}
        {!loading && !visibleBrands.length && (
          <div className="space-y-3">
            <p role="status" className="text-[var(--shop-muted)]">{loadError ? 'Brands could not be loaded. Try refreshing the page.' : query.trim() ? 'No available brands match your search.' : 'No models are available to browse by brand.'}</p>
            {!loadError && query.trim() && <Link to={`/marketplace?search=${encodeURIComponent(query.trim())}`} className="shop-secondary inline-flex">Search all models</Link>}
          </div>
        )}
        {featured && (
          <Link to={`/product/${encodeURIComponent(featured.id)}`} className="brand-feature" data-analytics-action="featured_model">
            <div className="brand-feature__body">
              <h2>{featured.name}</h2>
              <span className="brand-feature__action">View in-stock model <ArrowRight size={16} aria-hidden="true" /></span>
            </div>
            <img src={featured.image} alt="" decoding="async" />
          </Link>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {visibleBrands.map(brand => <Link key={brand.slug} to={`/brands/${brand.slug}`} className="brand-tile" aria-label={`Browse ${brand.name}`} data-analytics-action="brand">
            <div className="brand-tile__image">
              {brand.previewModel?.image && brand.previewModel.id !== featured?.id ? <img src={brand.previewModel.image} alt="" loading="lazy" decoding="async" className="brand-tile__cover" />
                : brand.coverImage ? <img src={brand.coverImage} alt="" loading="lazy" decoding="async" className="brand-tile__cover" />
                : brand.logo ? <img src={brand.logo} alt="" loading="lazy" decoding="async" />
                : null}
            </div>
            <div className="flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <h2 className="break-words font-semibold">{brand.name}</h2>
                <p className="mt-1 text-xs text-[var(--shop-muted)]">{brand.productCount} {brand.productCount === 1 ? 'model' : 'models'}{brand.inStockCount > 0 && brand.inStockCount < brand.productCount ? ` · ${brand.inStockCount} in stock` : ''}</p>
              </div>
              <ArrowRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-[var(--shop-accent)]" />
            </div>
          </Link>)}
        </div>
      </main>
      <Footer />
    </div>
  )
}
