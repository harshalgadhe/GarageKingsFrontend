import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import ProductPhotoPlaceholder from './ProductPhotoPlaceholder';
import { trackProductAnalytics } from '../../lib/analytics';
import { addModelToCart, readCart, subscribeCart, writeCart } from '../../lib/cart';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const formatPrice = value => money.format(value).replace(/\.00$/, '');

export default function ShopProductCard({ product, className = '', preview = false, showCollectorNote = false }) {
  const [failedImage, setFailedImage] = useState(null);
  const [message, setMessage] = useState('');
  const primaryControl = useRef(null);
  const moveFocus = useRef(false);
  const quantity = useSyncExternalStore(subscribeCart, () => {
    const item = readCart().find(item => item.id === product.id);
    return item ? item.quantity || 1 : 0;
  });
  useEffect(() => {
    if (moveFocus.current) {
      primaryControl.current?.focus();
      moveFocus.current = false;
    }
  }, [quantity]);
  const path = `/product/${encodeURIComponent(product.id)}`;
  const preorder = product.isPrebook || product.status === 'Pre-Order';
  const stock = Number(product.availableStock ?? product.stock);
  const limit = Math.min(stock, Number(product.maxQtyPerCustomer) || stock);
  const inStock = stock > 0 && !product.isSoldOut;
  const price = Number(product.price ?? product.sellingPrice);
  const deposit = Number(product.deposit ?? product.poAmount ?? product.prebookDepositAmount);
  const priced = Number.isFinite(price) && price > 0;
  const validDeposit = Number.isFinite(deposit) && deposit > 0 && deposit <= price;
  const canAdd = inStock && priced && (!preorder || validDeposit);
  const image = product.image;
  const note = showCollectorNote ? product.collectorNote : null;
  const Media = preview ? 'div' : Link;

  const add = event => {
    moveFocus.current = event.detail === 0;
    const result = addModelToCart({ ...product, price });
    if (result === 'added') {
      trackProductAnalytics('add_to_cart', [product]);
      setMessage(`${product.name} added to cart.`);
    } else {
      moveFocus.current = false;
      if (result === 'full') setMessage('Your cart is full. Review it to add another model.');
    }
  };

  function changeQuantity(event, delta) {
    const items = readCart();
    const item = items.find(entry => entry.id === product.id);
    if (!item) return;
    const next = (item.quantity || 1) + delta;
    if (delta > 0 && next > limit) return;
    moveFocus.current = next === 0 || (next >= limit && event.detail === 0);
    writeCart(next === 0 ? items.filter(entry => entry.id !== item.id)
      : items.map(entry => entry.id === item.id ? { ...entry, quantity: next } : entry));
    setMessage(`${product.name}, quantity ${next}.`);
  }

  return (
    <article className={`shop-card ${className}`}>
      <Media {...(!preview ? { to: path, 'aria-label': `View ${product.name}` } : {})} className="shop-card__media">
        {image && image !== failedImage
          ? <>
              <img className="shop-photo-fill" src={image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <img className="shop-photo-image" src={image} alt="" loading="lazy" decoding="async"
                onError={() => setFailedImage(image)} />
            </>
          : <ProductPhotoPlaceholder />}
      </Media>
      <div className="shop-card__body">
        <p className="shop-card__meta">{[product.brand, product.scale].filter(Boolean).join(' · ')}</p>
        <h3>{preview ? <span>{product.name}</span> : <Link to={path} title={product.name}>{product.name}</Link>}</h3>
        <p className="shop-card__availability">
          {!inStock ? 'Out of stock' : preorder ? 'Pre-order' : 'In stock'}
          {preorder && inStock && <span className="block">Est. arrival: {product.customerEta || 'To be confirmed'}</span>}
        </p>
        {note && <div className="collector-note"><strong>Why we picked it</strong><p>{note}</p></div>}
        <div className="shop-card__purchase">
          <div className="shop-card__price">
            {preorder && validDeposit && inStock ? <>
              <small>{formatPrice(price)} total {product.originalPrice > price && <del>{formatPrice(product.originalPrice)}</del>}</small>
              <div className="shop-card__final-price"><strong>{formatPrice(deposit)}</strong><span> deposit today</span></div>
            </> : <>
              {product.originalPrice > price && <small><del>{formatPrice(product.originalPrice)}</del></small>}
              <div className="shop-card__final-price"><strong>{priced ? formatPrice(price) : 'Price on enquiry'}</strong></div>
            </>}
          </div>
          {preview ? <span className={`shop-card__action ${canAdd ? 'shop-card__action--add' : ''}`}>{canAdd ? 'Add' : preorder && inStock ? 'Pre-order details' : 'View details'}{canAdd && <Plus size={14} aria-hidden="true" />}</span> : canAdd ? (quantity
          ? <div className="shop-card__action shop-card-stepper shop-card__stepper-enter">
              <button ref={primaryControl} type="button" onClick={event => changeQuantity(event, -1)} aria-label={`Decrease quantity of ${product.name}`}><Minus size={16} aria-hidden="true" /></button>
              <span key={quantity} className="shop-quantity-value tabular-nums" aria-label={`Quantity of ${product.name}`}>{quantity}</span>
              <button type="button" onClick={event => changeQuantity(event, 1)} disabled={quantity >= limit} aria-label={`Increase quantity of ${product.name}`}><Plus size={16} aria-hidden="true" /></button>
            </div>
          : <button ref={primaryControl} type="button" onClick={add} className="shop-card__action shop-card__action--add"
              aria-label={`Add ${product.name} to cart`}>Add <Plus size={14} aria-hidden="true" /></button>)
          : <Link to={path} className="shop-card__action">{preorder && inStock ? 'Pre-order details' : 'View details'} <ArrowUpRight size={15} aria-hidden="true" /></Link>}
        </div>
        {message && <p role="status" className={quantity || !message.startsWith('Your cart') ? 'sr-only' : 'shop-card__meta'}>{message}</p>}
      </div>
    </article>
  );
}
