import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { getCars, getRecommendations } from '../../lib/db'
import { getCurrentUser } from '../../lib/auth'
import { readRecentlyViewed } from '../../lib/recentlyViewed'
import ModelThumbnail from '../account/ModelThumbnail'

export const featuredBrands = ['Mini GT', 'Hot Wheels', 'Pop Race', 'Kaido House', 'Tarmac Works', 'Inno64']
export const brandCatalogLink = name => `/marketplace?${new URLSearchParams({ brand: name })}`

export default function StorefrontSearch({ dialog, open, onClose }) {
  const navigate = useNavigate()
  const field = useRef(null)
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState([])
  const [matches, setMatches] = useState(null)
  const [picks, setPicks] = useState([])
  const term = query.trim()

  useEffect(() => {
    if (!open) return
    setQuery('')
    setRecent(readRecentlyViewed())
    setMatches(null)
    field.current?.focus()
    const controller = new AbortController()
    getRecommendations(Boolean(getCurrentUser()), controller.signal)
      .then(products => { if (!controller.signal.aborted) setPicks(products.filter(product => product.reason !== 'collector').slice(0, 3)) })
      .catch(() => {})
    return () => { controller.abort(); setPicks([]) }
  }, [open])

  useEffect(() => {
    if (!open || !term) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      getCars({ search: term, limit: 5, page: 1, signal: controller.signal })
        .then(items => { if (!controller.signal.aborted) setMatches({ term, items }) })
        .catch(() => { if (!controller.signal.aborted) setMatches({ term, items: [] }) })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [open, term])

  const close = () => dialog.current?.close()
  const submit = (event) => {
    event.preventDefault()
    if (!term) return
    close()
    navigate(`/marketplace?${new URLSearchParams({ search: term })}`)
  }
  const modelLinks = (models) => <ul className="catalog-search__list">{models.map(model => <li key={model.id}>
    <Link to={`/product/${encodeURIComponent(model.id)}`} onClick={close}>
      <ModelThumbnail item={model} /><span>{model.name}</span>
    </Link>
  </li>)}</ul>
  return <dialog ref={dialog} onClose={onClose} className="catalog-popup catalog-search" aria-label="Search models"
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="catalog-popup__body">
      <form onSubmit={submit} className="catalog-search__form">
        <label className="catalog-search__field">
          <Search size={18} aria-hidden="true" />
          <input ref={field} type="search" aria-label="Search models" placeholder="Model, brand or SKU" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <button type="button" className="catalog-popup__close" onClick={close} aria-label="Close search"><X size={19} aria-hidden="true" /></button>
      </form>
      {term ? <section className="catalog-search__group" aria-label="Matching models">
        {matches?.term === term
          ? matches.items.length ? modelLinks(matches.items) : <p role="status">No models match your search.</p>
          : <p role="status">Searching…</p>}
        <button type="button" className="shop-secondary mt-3" onClick={submit}>View all results</button>
      </section> : <>
        {recent.length > 0 && <section className="catalog-search__group"><h2>Recently viewed</h2>{modelLinks(recent)}</section>}
        <section className="catalog-search__group">
          <h2>Browse by brand</h2>
          <div className="flex flex-wrap gap-2">{featuredBrands.map(name => <Link key={name} className="shop-secondary" to={brandCatalogLink(name)} onClick={close}>{name}</Link>)}</div>
        </section>
        {picks.length > 0 && <section className="catalog-search__group"><h2>{picks[0].reason === 'personal' ? 'Picked for your Garage' : 'Discover models'}</h2>{modelLinks(picks)}</section>}
      </>}
    </div>
  </dialog>
}
