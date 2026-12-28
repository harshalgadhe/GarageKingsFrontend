import { ThemeToggle } from './StorefrontTheme'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, ShoppingCart, Store, Tags, User } from 'lucide-react'
import { countCartModels, subscribeCart } from '../lib/cart'
import BrandWordmark from './common/BrandWordmark'

const destinations = [
  { to: '/', label: 'Garage', Icon: Search, selected: path => ['/', '/marketplace', '/collections'].includes(path) || path.startsWith('/product/') },
  { to: '/brands', label: 'Brands', Icon: Tags, selected: path => path.startsWith('/brands') },
  { to: '/cart', label: 'Cart', Icon: ShoppingCart, selected: path => path === '/cart' || path === '/checkout' },
  { to: '/account', label: 'Account', Icon: User, selected: path => path.startsWith('/account') },
]

const searchExamples = [
  'Porsche 911', 'Mini GT', 'Skyline GT-R', 'Hot Wheels',
  'Mazda MX-5', 'Kaido House', 'Lamborghini', 'Pop Race',
  'Liberty Walk', 'BMW M3', 'Tomica', '1:64',
]

function AnimatedSearchText() {
  const [example, setExample] = useState('')
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer
    let index = Math.floor(Math.random() * searchExamples.length)
    let length = 0
    let deleting = false
    function type() {
      const phrase = searchExamples[index]
      length += deleting ? -1 : 1
      setExample(phrase.slice(0, length))
      let delay = deleting ? 45 : 85
      if (length === phrase.length) {
        deleting = true
        delay = 1800
      } else if (length === 0) {
        deleting = false
        index = (index + 1) % searchExamples.length
        delay = 420
      }
      timer = window.setTimeout(type, delay)
    }
    function update() {
      window.clearTimeout(timer)
      if (motion.matches) setExample('')
      else timer = window.setTimeout(type, 500)
    }
    update()
    motion.addEventListener('change', update)
    return () => {
      window.clearTimeout(timer)
      motion.removeEventListener('change', update)
    }
  }, [])
  return <span className="storefront-search-prompt" aria-hidden="true">Search{example && <span className="storefront-search-example"> “{example}”</span>}</span>
}

function NavbarSearch({ query, setQuery, submit, autoFocus }) {
  const [focused, setFocused] = useState(false)
  return <form className="storefront-navbar-search storefront-navbar-search--active" role="search" onSubmit={submit}>
    <label className="storefront-search-field">
      <Search size={18} aria-hidden="true" />
      <span className="storefront-search-input">
        <input autoFocus={autoFocus} type="search" enterKeyHint="search" aria-label="Search models" value={query}
          onChange={event => setQuery(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
        {!focused && !query && <AnimatedSearchText />}
      </span>
    </label>
  </form>
}

export default function Navigation({ theme, shopFloor = true, searchField }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  function openSearch(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    // Search is eagerly loaded so the real input can mount within this gesture.
    // iOS does not open its keyboard for focus deferred by a lazy route import.
    flushSync(() => navigate('/search', { state: { focusSearch: true } }))
    document.querySelector('input[aria-label="Search models"]')?.focus({ preventScroll: true })
  }
  const cartCount = useSyncExternalStore(subscribeCart, countCartModels)
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'numeric' }).format(new Date())
  const renderDestination = ({ to, label, Icon, selected }, mobile = false) => {
    const active = selected(pathname)
    const isShop = shopFloor && to === '/'
    const DestinationIcon = isShop ? Store : Icon
    return (
      <Link key={to} to={to} className={mobile ? 'gk-dock-item shop-nav__dock-link' : 'shop-nav__link'}
        aria-current={active ? 'page' : undefined}>
        {to === '/cart' ? (
          <span className="nav-cart-icon">
            <DestinationIcon size={mobile ? 19 : 17} aria-hidden="true" />
            {cartCount > 0 && <span className="shop-nav__count">{cartCount}</span>}
          </span>
        ) : (mobile || to === '/account') && <DestinationIcon size={mobile ? 19 : 17} aria-hidden="true" />}
        <span>{isShop ? 'Shop' : label}</span>
      </Link>
    )
  }

  return (
    <>
      <header className={`shop-nav ${shopFloor ? 'shop-floor-nav' : ''} fixed inset-x-0 top-0 z-[80] pt-[env(safe-area-inset-top)]`} style={theme?.navigation ? { backgroundColor: theme.navigation } : undefined}>
        <div className={`mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6${shopFloor ? ' storefront-header-row' : ''}`}>
          <Link to="/" className={`min-h-11 w-28 shrink-0 place-items-center ${searchField ? 'hidden lg:grid' : 'grid'}`} aria-label="GarageKings home">
            <BrandWordmark light={shopFloor} />
          </Link>
          {shopFloor && (searchField
            ? <NavbarSearch {...searchField} />
            : <Link to="/search" onClick={openSearch} className="storefront-navbar-search" aria-label="Search models">
                <Search size={18} aria-hidden="true" />
                <AnimatedSearchText />
              </Link>)}
          <div className="flex items-center gap-2 storefront-header-actions">
            <nav className="hidden items-center gap-2 lg:flex" aria-label="Primary navigation">
              {destinations.map(item => renderDestination(item))}
            </nav>
            {shopFloor && <ThemeToggle />}
          </div>
        </div>
        {date === '15/08' && <div className="absolute inset-x-0 bottom-0 h-0.5 bg-[linear-gradient(90deg,#ff9933_33%,white_33%,white_66%,#138808_66%)]" title="Independence Day" />}
      </header>
      <nav className={`shop-nav ${shopFloor ? 'shop-floor-nav' : ''} gk-mobile-dock fixed inset-x-0 bottom-0 z-[90] grid h-[calc(64px+var(--gk-dock-inset))] grid-cols-4 items-center px-1 pb-[var(--gk-dock-inset)] lg:hidden`}
        style={theme?.navigation ? { backgroundColor: theme.navigation } : undefined} aria-label="Mobile navigation">
        {destinations.map(item => renderDestination(item, true))}
      </nav>
    </>
  )
}
