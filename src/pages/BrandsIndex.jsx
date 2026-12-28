import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import PageLoader from '../components/PageLoader'
import { buildBrandTheme } from '../data/brandThemes'
import { getBrands } from '../lib/db'

export default function BrandsIndex() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = params.get('search') || ''
  const setQuery = value => { const next = new URLSearchParams(params); if(value)next.set('search',value);else next.delete('search');setParams(next,{replace:true}) }
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true
    getBrands(false, { directory: 'all' })
      .then((records) => {
        if (active) setBrands((Array.isArray(records) ? records : []).map(buildBrandTheme).filter(Boolean))
      })
      .catch(() => active && setLoadError(true))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const visibleBrands = useMemo(() => {
    const value = query.trim().toLowerCase()
    return brands.filter(brand => brand.name.toLowerCase().includes(value))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [brands, query])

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
            <p role="status" className="text-[var(--shop-muted)]">{loadError ? 'Brands could not be loaded. Try refreshing the page.' : query.trim() ? 'No brands match your search.' : 'No brands listed yet.'}</p>
            {!loadError && query.trim() && <Link to={`/marketplace?search=${encodeURIComponent(query.trim())}`} className="shop-secondary inline-flex">Search all models</Link>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {visibleBrands.map(brand => <Link key={brand.slug} to={`/brands/${brand.slug}`} className="brand-tile" aria-label={`Browse ${brand.name}`} data-analytics-action="brand">
            <div className="brand-tile__image">
              {brand.logo && <img src={brand.logo} alt="" loading="lazy" decoding="async" onError={event => { event.currentTarget.hidden = true }} />}
            </div>
            <div className="flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <h2 className="break-words font-semibold">{brand.name}</h2>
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
