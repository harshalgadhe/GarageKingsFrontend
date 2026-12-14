import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

const slides = ['/collector-picks-hero.webp', '/collector-picks-heritage.webp', '/collector-picks-japan.webp']

export default function CatalogHero() {
  const hero = useRef(null)
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = window.setInterval(() => {
      if (!document.hidden && !motion.matches && !hero.current?.matches(':hover,:focus-within')) {
        setCurrent(index => (index + 1) % slides.length)
      }
    }, 6500)
    return () => window.clearInterval(timer)
  }, [current])

  return <section ref={hero} className="catalog-opening catalog-hero" aria-labelledby="catalog-intro">
    {slides.map((src, index) => <img key={src} src={src} alt="" width="1200" height="600"
      data-active={current === index} fetchPriority={index === 0 ? 'high' : 'low'} decoding="async" />)}
    <div className="catalog-opening__copy">
      <div><h1 id="catalog-intro">Build your garage</h1><p>Collect now. Ship models together later.</p></div>
      <Link to="/collections" className="shop-secondary" data-analytics-action="all_collector_picks">Collector Picks <ArrowRight size={14} aria-hidden="true" /></Link>
    </div>
  </section>
}
