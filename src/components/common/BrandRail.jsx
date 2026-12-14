import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { brandCatalogLink } from '../../lib/featuredBrands'

const motionQuery = '(prefers-reduced-motion: reduce)'

export default function BrandRail({ brands }) {
  const viewport = useRef(null)
  const firstGroup = useRef(null)
  const activePointer = useRef(null)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(motionQuery).matches)

  useEffect(() => {
    const media = window.matchMedia(motionQuery)
    const update = event => setReducedMotion(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (reducedMotion || !brands.length) return
    const rail = viewport.current
    const releasePointer = event => {
      if (event.pointerId === activePointer.current) activePointer.current = null
    }
    window.addEventListener('pointerup', releasePointer)
    window.addEventListener('pointercancel', releasePointer)
    let frame
    let previous = 0
    let position = rail.scrollLeft
    let observed = rail.scrollLeft
    function advance(now) {
      if (rail.scrollLeft !== observed) position = rail.scrollLeft
      const width = firstGroup.current?.getBoundingClientRect().width
      if (previous && width && activePointer.current === null && !rail.querySelector(':focus-visible')) {
        position = (position + Math.min(45, now - previous) * 0.035) % width
        rail.scrollLeft = position
      }
      observed = rail.scrollLeft
      previous = now
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointerup', releasePointer)
      window.removeEventListener('pointercancel', releasePointer)
      activePointer.current = null
    }
  }, [reducedMotion, brands.length])

  const group = duplicate => <ul className="catalog-brand-rail__group" ref={duplicate ? undefined : firstGroup} aria-hidden={duplicate || undefined}>
    {brands.map(({ name, logoUrl }) => <li key={name}><Link to={brandCatalogLink(name)} title={name} tabIndex={duplicate ? -1 : undefined}>
      {logoUrl && <img src={logoUrl} alt="" width="36" height="28" loading="lazy" decoding="async" />}
      <span>{name}</span>
    </Link></li>)}
  </ul>
  return <section className="catalog-brand-rail" aria-label={brands.length ? 'Shop by brand' : undefined}>
    {brands.length > 0 && <div ref={viewport} className="catalog-brand-rail__track" data-moving={!reducedMotion} onPointerDown={event => { activePointer.current = event.pointerId }}>
      {group(false)}{!reducedMotion && <>{group(true)}{group(true)}</>}
    </div>}
  </section>
}
