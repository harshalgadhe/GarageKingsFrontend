import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './holiday.css'

const campaigns = [
  { start: Date.parse('2026-12-23T00:00:00+05:30'), season: 'christmas' },
  { start: Date.parse('2026-12-28T00:00:00+05:30'), season: 'new-year' },
  { start: Date.parse('2027-01-06T00:00:00+05:30'), season: null },
]

function currentSeason() {
  return campaigns.findLast(({ start }) => start <= Date.now())?.season ?? null
}

export function useHoliday() {
  const [season, setSeason] = useState(currentSeason)
  useEffect(() => {
    let timer
    function refresh() {
      clearTimeout(timer)
      setSeason(currentSeason())
      const next = campaigns.find(({ start }) => start > Date.now())
      if (next) timer = setTimeout(refresh, Math.min(86400000, Math.max(1, next.start - Date.now())))
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return season
}

const models = [
  { id: '07014665-c834-47b0-ad32-2f43d14418db', name: 'Peanuts GT-R Duo', photos: ['blue', 'red'],
    christmas: 'Twice the joy', 'new-year': 'Two on the grid' },
  { id: 'd067cdce-a078-4a29-9d2c-a8eddcd3f58d', name: 'Skeleton Rexy #77', photos: ['skeleton'],
    christmas: 'A glow in the snow', 'new-year': 'After midnight' },
]

export function HolidayHero({ season }) {
  const [index, setIndex] = useState(season === 'christmas' ? 0 : 1)
  const hero = useRef(null)
  const model = models[index]
  const touch = useRef(null)
  const swiped = useRef(false)
  function advance() {
    setIndex(previous => 1 - previous)
  }
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const hover = window.matchMedia('(hover: hover)')
    const timer = setInterval(() => {
      if (document.hidden || motion.matches || touch.current !== null) return
      if (hover.matches && hero.current?.matches(':hover')) return
      if (!hero.current?.matches(':focus-visible')) advance()
    }, 6500)
    return () => clearInterval(timer)
  }, [index])

  return <section className="season-feature" data-dark={index === 1}>
    <Link ref={hero} to={`/product/${model.id}`} className="season-link" aria-label={`View ${model.name} pre-order`}
      draggable={false}
      onKeyDown={event => {
        if (['ArrowLeft','ArrowRight'].includes(event.key)) {
          event.preventDefault()
          advance()
        }
      }}
      onPointerDown={event => {
        swiped.current = false
        touch.current = event.clientX
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerCancel={() => { touch.current = null }}
      onPointerUp={event => {
        if (touch.current !== null && Math.abs(event.clientX - touch.current) > 45) {
          swiped.current = true
          advance()
        }
        touch.current = null
      }}
      onClick={event => {
        if (swiped.current && event.detail) event.preventDefault()
        swiped.current = false
      }}>
      <div className="season-copy">
        <strong>{season === 'christmas' ? 'Christmas' : 'New Year'} ／ Mini GT</strong>
        <h1>{model[season]}</h1>
        <p>{model.name} · Pre-order</p>
      </div>
      <div className="season-photos" key={model.id}>
        {model.photos.map(photo => <img key={photo} draggable={false} src={`/holiday/${photo}.webp`} alt="" />)}
      </div>
      {season === 'new-year' && <div className="sky-bursts" aria-hidden="true">
        {[0, 1, 2].map(n => <i key={n} />)}
      </div>}
    </Link>
  </section>
}

export function Snowfall() {
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const update = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return <div className="shop-snow" aria-hidden="true" hidden={hidden}>
    {Array.from({ length: 46 }, (_, i) => <i key={i} style={{
      left: `${(i * 37) % 100}%`, animationDelay: `-${i * .37}s`,
      animationDuration: `${5 + i % 6}s`,
    }} />)}
  </div>
}

export function TreeRun() {
  return <div className="tree-run" aria-hidden="true">
    <span className="wagon"><i /></span>
    <span className="parcel" /><span className="parcel" />
  </div>
}
