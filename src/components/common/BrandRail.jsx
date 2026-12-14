import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { brandCatalogLink, featuredBrands } from './StorefrontSearch'

export default function BrandRail() {
  const viewport = useRef(null)

  useEffect(() => {
    const rail = viewport.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = window.setTimeout(() => {
      const nextLogo = rail.querySelector('li:nth-child(2)')
      if (!motion.matches && nextLogo && rail.scrollWidth > rail.clientWidth &&
          rail.scrollLeft === 0 && !rail.matches(':hover,:focus-within')) {
        rail.scrollTo({ left: nextLogo.offsetLeft - rail.querySelector('li').offsetLeft, behavior: 'smooth' })
      }
    }, 1000)
    const cancel = () => window.clearTimeout(timer)
    rail.addEventListener('pointerdown', cancel)
    rail.addEventListener('focusin', cancel)
    return () => {
      cancel()
      rail.removeEventListener('pointerdown', cancel)
      rail.removeEventListener('focusin', cancel)
    }
  }, [])

  return <section className="catalog-brand-rail" aria-label="Shop by brand">
    <div ref={viewport} className="catalog-brand-rail__track">
      <ul className="catalog-brand-rail__group">
        {featuredBrands.map(name => <li key={name}><Link to={brandCatalogLink(name)}>
          <img src={`/collector-brands/${name.toLowerCase().replaceAll(' ', '-')}.webp`} alt="" width="36" height="28" decoding="async" />
          <span>{name}</span>
        </Link></li>)}
      </ul>
    </div>
  </section>
}
