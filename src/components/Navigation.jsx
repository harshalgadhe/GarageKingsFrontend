import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CircleHelp, FileText, Info, Menu, Search, ShoppingCart, Store, Tags, User, X } from 'lucide-react'
import { SiInstagram, SiWhatsapp } from 'react-icons/si'
import { countCartModels, subscribeCart } from '../lib/cart'
import BrandWordmark from './common/BrandWordmark'
import StorefrontSearch from './common/StorefrontSearch'
import { CONTACT, WHATSAPP_URL } from '../data/content'

const destinations = [
  { to: '/', label: 'Garage', Icon: Search, selected: path => ['/', '/marketplace', '/collections'].includes(path) || path.startsWith('/product/') },
  { to: '/brands', label: 'Brands', Icon: Tags, selected: path => path.startsWith('/brands') },
  { to: '/cart', label: 'Cart', Icon: ShoppingCart, selected: path => path === '/cart' || path === '/checkout' },
  { to: '/account', label: 'Account', Icon: User, selected: path => path.startsWith('/account') },
]

export default function Navigation({ theme, shopFloor = true }) {
  const { pathname, hash, key } = useLocation()
  const cartCount = useSyncExternalStore(subscribeCart, countCartModels)
  const menu = useRef(null)
  const search = useRef(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const closeMenu = () => menu.current?.close()
  const openSearch = () => {
    if (!search.current?.open) search.current?.showModal()
    setSearchOpen(true)
  }
  useEffect(() => {
    if (hash === '#marketplace-search-input' && shopFloor) openSearch()
  }, [hash, key, shopFloor])
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'numeric' }).format(new Date())
  const renderDestination = ({ to, label, Icon, selected }, mobile = false) => {
    const active = selected(pathname)
    const isShop = shopFloor && to === '/'
    const DestinationIcon = isShop ? Store : Icon
    return (
      <Link key={to} to={to} className={mobile ? 'gk-dock-item shop-nav__dock-link' : 'shop-nav__link'}
        aria-current={active ? 'page' : undefined}>
        {(mobile || to === '/cart' || to === '/account') && <DestinationIcon size={mobile ? 19 : 17} aria-hidden="true" />}
        <span>{isShop ? 'Shop' : label}{to === '/cart' && cartCount > 0 && <span className="shop-nav__count"> {cartCount}</span>}</span>
      </Link>
    )
  }

  return (
    <>
      <header className={`shop-nav ${shopFloor ? 'shop-floor-nav' : ''} fixed inset-x-0 top-0 z-[80] pt-[env(safe-area-inset-top)]`} style={theme?.navigation ? { backgroundColor: theme.navigation } : undefined}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="grid min-h-11 w-28 shrink-0 place-items-center" aria-label="GarageKings home">
            <BrandWordmark light={shopFloor} />
          </Link>
          <div className="flex items-center gap-2">
            {shopFloor && <div className="flex items-center gap-2">
              <button type="button" onClick={openSearch} className="shop-nav__search" aria-label="Search models" aria-haspopup="dialog">
                <Search size={19} aria-hidden="true" />
              </button>
              <button type="button" className="shop-nav__search lg:hidden" aria-label="Open menu" aria-haspopup="dialog" aria-controls="shop-mobile-menu" onClick={() => menu.current?.showModal()}>
                <Menu size={21} aria-hidden="true" />
              </button>
            </div>}
            <nav className="hidden items-center gap-2 lg:flex" aria-label="Primary navigation">
              {destinations.map(item => renderDestination(item))}
            </nav>
          </div>
        </div>
        {date === '15/08' && <div className="absolute inset-x-0 bottom-0 h-0.5 bg-[linear-gradient(90deg,#ff9933_33%,white_33%,white_66%,#138808_66%)]" title="Independence Day" />}
      </header>
      <nav className={`shop-nav ${shopFloor ? 'shop-floor-nav' : ''} gk-mobile-dock fixed inset-x-0 bottom-0 z-[90] grid h-[calc(64px+var(--gk-dock-inset))] grid-cols-4 items-center px-1 pb-[var(--gk-dock-inset)] lg:hidden`}
        style={theme?.navigation ? { backgroundColor: theme.navigation } : undefined} aria-label="Mobile navigation">
        {destinations.map(item => renderDestination(item, true))}
      </nav>
      {shopFloor && <StorefrontSearch dialog={search} open={searchOpen} onClose={() => setSearchOpen(false)} />}
      {shopFloor && <dialog ref={menu} id="shop-mobile-menu" className="shop-mobile-menu" aria-labelledby="shop-menu-heading"
        onClick={event => { if (event.target === event.currentTarget) closeMenu() }}>
        <div className="shop-mobile-menu__content">
          <div className="flex items-center justify-between gap-3">
            <h2 id="shop-menu-heading" className="text-lg font-semibold">Menu</h2>
            <button type="button" className="shop-nav__search" aria-label="Close menu" onClick={closeMenu}><X size={19} aria-hidden="true" /></button>
          </div>
          <nav aria-label="Help and Garage Kings">
            <Link to="/help" onClick={closeMenu}><CircleHelp size={18} aria-hidden="true" /> Help &amp; FAQ</Link>
            <Link to="/about" onClick={closeMenu}><Info size={18} aria-hidden="true" /> About us</Link>
            <Link to="/policies" onClick={closeMenu}><FileText size={18} aria-hidden="true" /> Terms &amp; privacy</Link>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" onClick={closeMenu}><SiWhatsapp size={18} aria-hidden="true" /> WhatsApp</a>
            <a href={CONTACT.instagramUrl} target="_blank" rel="noopener noreferrer" onClick={closeMenu}><SiInstagram size={18} aria-hidden="true" /> Instagram</a>
          </nav>
        </div>
      </dialog>}
    </>
  )
}
