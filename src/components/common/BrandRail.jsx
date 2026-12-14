import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { brandCatalogLink, featuredBrands } from './StorefrontSearch'

export default function BrandRail() {
  const viewport = useRef(null)
  const firstGroup = useRef(null)
  const resumeAfter = useRef(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = event => setReduced(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (paused || reduced) return
    const rail = viewport.current
    let frame
    let previous = 0
    let position = rail.scrollLeft
    let observed = rail.scrollLeft
    function scroll(time) {
      if (rail.scrollLeft !== observed) position = rail.scrollLeft
      const width = firstGroup.current?.offsetWidth || 0
      if (previous && width > rail.clientWidth && time > resumeAfter.current && !rail.matches(':hover,:focus-within')) {
        position = (position + Math.min(45, time - previous) * 0.035) % width
        rail.scrollLeft = position
      }
      observed = rail.scrollLeft
      previous = time
      frame = requestAnimationFrame(scroll)
    }
    frame = requestAnimationFrame(scroll)
    return () => cancelAnimationFrame(frame)
  }, [paused, reduced])

  const defer = () => { resumeAfter.current = performance.now() + 4000 }
  const group = duplicate => <ul className="catalog-brand-rail__group" ref={duplicate ? undefined : firstGroup} aria-hidden={duplicate || undefined}>
    {featuredBrands.map(name => <li key={name}><Link to={brandCatalogLink(name)} tabIndex={duplicate ? -1 : undefined}>
      <img src={`/collector-brands/${name.toLowerCase().replaceAll(' ', '-')}.webp`} alt="" width="36" height="28" decoding="async" />
      <span>{name}</span>
    </Link></li>)}
  </ul>
  return <section className="catalog-brand-rail" aria-label="Shop by brand">
    <div ref={viewport} className="catalog-brand-rail__track" onPointerDown={defer} onWheel={defer}>
      {group(false)}{!reduced && group(true)}
    </div>
    {!reduced && <button type="button" className="catalog-brand-rail__toggle" aria-label={paused ? 'Play brand scroll' : 'Pause brand scroll'}
      onClick={() => setPaused(value => !value)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
  </section>
}
