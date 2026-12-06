import { useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

const SCENES = [
  { number: '01', eyebrow: 'Models chosen by collectors', title: ['Some people see toys.', 'We see the stories', 'worth keeping.'], body: 'GarageKings brings together scale models with strong design, history and collector appeal.', image: '/journey-entrance.webp', tone: '#050505', accent: '#E1BD65' },
  { number: '02', eyebrow: 'See the important details', title: ['Look closer.', 'Every angle tells', 'you something.'], body: 'See the photos, packaging and model details before ordering.', image: '/journey-inspection.webp', tone: '#070A08', accent: '#76B18C' },
  { number: '03', eyebrow: 'A focused collection', title: ['Not every model', 'makes it into', 'the Garage.'], body: 'We choose models we would be happy to own, from familiar favourites to limited releases.', image: '/journey-archive.webp', tone: '#0D0807', accent: '#E06C5A' },
  { number: '04', eyebrow: 'Talk to a real person', title: ['Found your model?', 'Talk to someone', 'who understands it.'], body: 'Ask about availability, condition, delivery or collection directly on WhatsApp or Instagram.', image: '/journey-desk.webp', tone: '#090806', accent: '#E1BD65' },
]

export default function VaultScrollJourney() {
  const reduceMotion = useReducedMotion()
  const [activeScene, setActiveScene] = useState(0)
  const pointerStart = useRef(null)
  const scene = SCENES[activeScene]

  const goTo = (index) => setActiveScene((index + SCENES.length) % SCENES.length)

  return (
    <section
      id="hero"
      aria-roledescription="carousel"
      aria-label="The GarageKings story"
      className="relative w-full overflow-hidden border-b border-white/[0.07]"
      onPointerDown={(event) => { pointerStart.current = event.clientX }}
      onPointerUp={(event) => {
        if (pointerStart.current == null) return
        const distance = event.clientX - pointerStart.current
        if (Math.abs(distance) > 55) goTo(activeScene + (distance < 0 ? 1 : -1))
        pointerStart.current = null
      }}
    >
      <div className="relative mx-auto grid w-full max-w-7xl gap-5 px-4 pb-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-10 lg:py-12">
        <div className="order-2 z-20 self-center lg:order-1 ">
          <AnimatePresence mode="wait">
            <motion.div key={`copy-${activeScene}`} initial={reduceMotion ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? {} : { opacity: 0, y: -14 }} transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}>
              <div className="mb-3 flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.18em] sm:text-[9px]" style={{ color: "#805d23" }}><span>{scene.number}</span><span className="h-px w-8" style={{ backgroundColor: scene.accent }} /><span>{scene.eyebrow}</span></div>
              <h1 className="text-[clamp(2rem,9vw,3rem)] font-semibold leading-[0.91] tracking-[-0.045em] text-[var(--shop-text)] lg:text-[clamp(2.8rem,4.5vw,5.1rem)]">
                {scene.title.map(line => <span key={line} className="block" >{line}</span>)}
              </h1>
              <p className="mt-4 max-w-[42ch] text-[13px] leading-relaxed text-[var(--shop-muted)] sm:text-base lg:mt-6">{scene.body}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="order-1 relative aspect-[4/3] min-w-0 lg:order-2">
          <AnimatePresence mode="wait">
            <motion.div key={scene.image} initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={reduceMotion ? {} : { opacity: 0, scale: 1.015 }} transition={{ duration: reduceMotion ? 0 : 0.65, ease: [0.16, 1, 0.3, 1] }} className="relative h-full overflow-hidden rounded-2xl border border-white/[0.07] bg-[#080808]">
              <img src={scene.image} alt="GarageKings diecast model" fetchPriority={activeScene === 0 ? 'high' : 'auto'} loading={activeScene === 0 ? 'eager' : 'lazy'} className="h-full w-full select-none object-cover object-center" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="relative z-30 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pb-5 sm:px-6">
        <Link to="/marketplace?availability=in-stock" className="shop-primary">Shop in-stock models <ArrowUpRight size={16} aria-hidden="true" /></Link>
        <div className="flex" aria-label="Story slides">
          {SCENES.map((item, index) => <button key={item.number} onClick={() => goTo(index)} type="button" aria-pressed={index === activeScene} aria-label={`Show story ${item.number}`} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-[#f1f1f1]"><span aria-hidden="true" className={`h-1 w-5 rounded-full ${index === activeScene ? 'bg-[#bd2630]' : 'bg-[#bcbcbc]'}`} /></button>)}
        </div>
      </div>
      <div className="sr-only" aria-live="polite">Story {activeScene + 1} of {SCENES.length}</div>
    </section>
  )
}
