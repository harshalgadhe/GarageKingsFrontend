import { Link, useLocation } from 'react-router-dom';
import { SiInstagram, SiWhatsapp } from 'react-icons/si';
import { BRAND, CONTACT, WHATSAPP_URL } from '../data/content';
import BrandWordmark from './common/BrandWordmark';
import ShoppingTour from './common/ShoppingTour';
import { analyticsEnabled, analyticsPreferencesEvent } from '../lib/analytics';

export default function Footer() {
  const { pathname } = useLocation();
  return (
    <footer className="shop-footer">
      <ShoppingTour key={pathname} pathname={pathname} />
      <div className="shop-footer__content">
        <div className="shop-footer__brand">
          <Link to="/" aria-label="Garage Kings home"><BrandWordmark light /></Link>
          <p>Diecast model cars for collectors.</p>
        </div>
        <nav aria-label="Footer shopping">
          <h2>Shop</h2>
          <Link to="/marketplace?availability=in-stock">In stock</Link>
          <Link to="/marketplace?availability=pre-order">Pre-orders</Link>
          <Link to="/brands">Brands</Link>
          <Link to="/collections">Collector picks</Link>
        </nav>
        <nav aria-label="Footer customer help">
          <h2>Customer care</h2>
          <Link to="/account#website-orders">Your orders</Link>
          <Link to="/help">Help &amp; FAQ</Link>
          <Link to="/policies">Terms &amp; privacy</Link>
          {analyticsEnabled && <button type="button" className="w-fit text-left" onClick={() => window.dispatchEvent(new Event(analyticsPreferencesEvent))}>Analytics preferences</button>}
        </nav>
        <nav className="shop-footer__community" aria-label="Footer Garage Kings links">
          <h2>Garage Kings</h2>
          <div className="shop-footer__community-links">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-analytics-action="whatsapp"><SiWhatsapp size={16} aria-hidden="true" /> WhatsApp</a>
            <a href={CONTACT.instagramUrl} target="_blank" rel="noopener noreferrer" data-analytics-action="instagram"><SiInstagram size={16} aria-hidden="true" /> Instagram</a>
          </div>
        </nav>
      </div>
      <p className="shop-footer__copyright">© {new Date().getFullYear()} {BRAND.name}</p>
    </footer>
  );
}
