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
    if (!value) return brands
    return brands.filter((brand) => `${brand.name} ${brand.origin} ${brand.style}`.toLowerCase().includes(value))
  }, [brands, query])

  const searchCollection = (event) => {
    event.preventDefault()
    const value = query.trim()
    navigate(value ? `/marketplace?search=${encodeURIComponent(value)}` : '/marketplace')
  }

  return (
    <div className="shop-page shop-floor shop-warm flex min-h-screen flex-col pt-16">
      <Navigation shopFloor />
      <main className="shop-wrap flex-1 pb-12">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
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
        {!loading && !visibleBrands.length && <p role="status" className="text-[var(--shop-muted)]">{loadError ? 'Brands could not be loaded. Try refreshing the page.' : 'No brands match your search.'}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visibleBrands.map(brand => <Link key={brand.slug} to={`/brands/${brand.slug}`} className="brand-tile" data-analytics-action="brand">
            <div className="brand-tile__image">
              {brand.logo ? <img src={brand.logo} alt="" loading="lazy" />
                : brand.coverImage ? <img src={brand.coverImage} alt="" loading="lazy" className="brand-tile__cover" />
                : <span aria-hidden="true">{brand.name.slice(0, 2)}</span>}
            </div>
            <div className="flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <h2 className="break-words font-semibold">{brand.name}</h2>
                <p className="text-xs text-[var(--shop-muted)]">{brand.productCount} {brand.productCount === 1 ? 'model' : 'models'}</p>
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
