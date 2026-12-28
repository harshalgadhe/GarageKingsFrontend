import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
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
    {/* Match the outlines in the 1200 × 800 studio shots cropped to 2:1 at 35%. */}
    {index === 0 && <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <clipPath id="peanuts-blue" clipPathUnits="objectBoundingBox">
          <path transform="scale(.0008333333 .0016666667) translate(0 -70)" clipRule="evenodd"
            d="M220 499L245 490 247 478 237 480Q215 467 247 433L248 418Q284 345 372 341L427 320 432 300 425 296Q424 284 449 292L515 247Q569 209 760 236L807 240 813 205 736 192 735 199 699 210 698 182 738 164 1003 210 998 247 961 260 960 233 879 218 867 247Q961 267 955 359L956 389 927 418 915 420Q896 457 853 455L609 530 599 530Q589 551 529 553L481 566 373 554 242 520Z M831 241L845 244 853 213 839 210Z" />
        </clipPath>
        <clipPath id="peanuts-red" clipPathUnits="objectBoundingBox">
          <path transform="scale(.0008333333 .0016666667) translate(0 -70)"
            d="M252 484L253 456 259 453Q244 420 280 367L309 357 299 337 254 325 254 340 205 347 199 309 253 305 370 334Q537 209 718 292L749 288Q943 309 956 379L980 398 965 395 966 413 991 427 992 432 949 446 943 441Q925 472 874 470L612 535Q593 563 531 548L402 542 284 513Z" />
        </clipPath>
      </defs>
    </svg>}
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
    </Link>
  </section>
}

export function SeasonalFireworks() {
  const season = useHoliday()
  const { pathname } = useLocation()
  return season === 'new-year' && !pathname.startsWith('/admin') ? <NewYearFireworks /> : null
}

function NewYearFireworks() {
  const [deadline] = useState(() => {
    const now = Date.now()
    try {
      const key = 'gk-newyear-fireworks-2027-start'
      const saved = Number(sessionStorage.getItem(key))
      const start = saved > 0 && saved <= now ? saved : now
      sessionStorage.setItem(key, String(start))
      return start + 10 * 60 * 1000
    } catch { return now + 10 * 60 * 1000 }
  })
  const [active, setActive] = useState(() => Date.now() < deadline)
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const refresh = () => { setHidden(document.hidden); setActive(Date.now() < deadline) }
    const timer = setTimeout(() => setActive(false), Math.max(0, deadline - Date.now()))
    document.addEventListener('visibilitychange', refresh)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [deadline])
  if (!active) return null
  return <div className="site-fireworks" aria-hidden="true" hidden={hidden}>
    {['#ec6f88', '#79b9ee', '#9ed5b7', '#e5b864', '#b9a2e1', '#ec8e6f', '#8bcbd5', '#e3b4d3'].map((color, i) =>
      <i key={color} style={{ '--burst-color': color, '--burst-x': `${[8, 85, 29, 72, 12, 91, 47, 64][i]}%`, '--burst-y': `${[12, 29, 59, 10, 77, 68, 34, 82][i]}%`, animationDelay: `-${i * 1.3}s` }} />)}
  </div>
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
