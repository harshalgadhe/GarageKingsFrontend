import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Trash2, ShoppingCart, ArrowLeft, ArrowRight, Plus, Minus } from 'lucide-react'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import { readCart, writeCart } from '../lib/cart'
import { getProduct } from '../lib/db'
import StorefrontBackLink, { browsingReturnPath } from '../components/common/StorefrontBackLink'

export default function Cart() {
  const navigate = useNavigate()
  const [cartItems, setCartItems] = useState(() => readCart())
  const [availability, setAvailability] = useState({})
  const productIds = JSON.stringify([...new Set(cartItems.map(item => item.id))].sort())
  const modelCount = JSON.parse(productIds).length
  const unitCount = cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0)
  const checkingStock = cartItems.some(item => !Object.hasOwn(availability, item.id))
  const hasInvalidQuantity = cartItems.some(item => (item.quantity || 1) > availability[item.id]?.limit)
  const hasInvalidDeposit = cartItems.some(item => availability[item.id]?.invalidDeposit)
  const lineAmount = item => (availability[item.id]?.dueNow ?? Number(item.price || 0)) * (item.quantity || 1)
  const laterBalance = cartItems.reduce((sum, item) => sum + (availability[item.id]?.dueLater || 0) * (item.quantity || 1), 0)

  useEffect(() => {
    let active = true
    Promise.all(JSON.parse(productIds).map(async id => {
      const product = await getProduct(id)
      const stock = Number(product?.availableStock ?? product?.stock ?? 0)
      const cap = Number(product?.maxQtyPerCustomer) || stock
      const price = Number(product?.price ?? product?.sellingPrice ?? 0)
      const isPreorder = Boolean(product?.isPrebook || product?.status === 'Pre-Order')
      const deposit = Number(product?.deposit ?? product?.poAmount ?? 0)
      return [id, { limit: product && !product.isSoldOut ? Math.max(0, Math.min(stock, cap)) : 0,
        isPreorder, invalidDeposit: isPreorder && !(deposit > 0 && deposit <= price),
        dueNow: product ? isPreorder ? deposit : price : undefined,
        dueLater: isPreorder ? Math.max(0, price - deposit) : 0 }]
    })).then(entries => { if (active) setAvailability(Object.fromEntries(entries)) })
    return () => { active = false }
  }, [productIds])

  // Keep cart in sync with updates from other components
  useEffect(() => {
    const sync = () => { setCartItems(readCart()) }
    window.addEventListener('gk_cart_updated', sync)
    window.addEventListener('gk_user_updated', sync)
    return () => {
      window.removeEventListener('gk_cart_updated', sync)
      window.removeEventListener('gk_user_updated', sync)
    }
  }, [])

  const saveCart = (newCart) => {
    setCartItems(newCart)
    writeCart(newCart)
  }

  const updateQuantity = (id, change) => {
    const newCart = cartItems.map(item => {
      if (item.id === id) {
        const current = item.quantity || 1
        if (change > 0 && !(current < availability[id]?.limit)) return item
        const newQty = Math.max(1, current + change)
        return { ...item, quantity: newQty }
      }
      return item
    })
    saveCart(newCart)
  }

  const removeItem = (id) => {
    const newCart = cartItems.filter(item => item.id !== id)
    saveCart(newCart)
  }

  const getSubtotal = () => {
    return cartItems.reduce((sum, item) => sum + lineAmount(item), 0)
  }


  return (
    <div className="shop-page shop-floor shop-warm min-h-[100svh] pt-16 flex flex-col">
      <Navigation shopFloor />

      <div className="shop-wrap flex-1 pb-10">
        {/* Breadcrumb / Back Link */}
        <StorefrontBackLink
          className="shop-back mb-3"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          Back
        </StorefrontBackLink>

        <header className="mb-5 sm:mb-7">
          <h1 className="shop-heading">Your cart</h1>
          {modelCount > 0 && <p className="mt-3 text-sm text-[var(--shop-muted)]">Review your models before checkout. Stock is reserved when you submit your order.</p>}
        </header>

        {cartItems.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-16 md:py-24 text-center">
            <div className="w-20 h-20 rounded-full bg-white/[0.02] border border-[var(--shop-border)] flex items-center justify-center mb-6">
              <ShoppingCart className="w-8 h-8 text-[var(--shop-muted)]" />
            </div>
            <h2 className="mb-3 text-xl font-semibold">Your cart is empty</h2>
            <p className="text-sm text-[var(--shop-muted)] max-w-md leading-relaxed mb-8">
              Browse the Garage to find your next model.
            </p>
            <Link
              to="/marketplace"
              className="shop-primary"
            >
              Browse models <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          /* Cart Details Grid */
          <div className="shop-order-grid">
            {/* Left Side: Items list */}
            <div className="shop-panel shop-line-list">
              {cartItems.map((item) => (
                <div 
                  key={item.id} 
                  className="shop-panel shop-cart-line grid min-w-0 gap-3 p-3 sm:p-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center"
                >
                  {/* Product Info Group */}
                  <div className="flex min-w-0 gap-4 items-center">
                    {/* Image */}
                    <div className="size-20 sm:size-24 rounded-xl overflow-hidden bg-[#f1f0ee] flex-shrink-0 border border-[var(--shop-border)] relative">
                      <img 
                        src={item.image || '/brand-mark.webp'}
                        alt={item.name} 
                        onError={(e) => {
                          e.target.src = '/brand-mark.webp';
                          e.target.className = "w-full h-full object-contain p-3 bg-zinc-950/80 pointer-events-none select-none";
                        }}
                        className={item.image ? "w-full h-full object-contain pointer-events-none select-none" : "w-full h-full object-contain p-3 bg-zinc-950/80 pointer-events-none select-none"}
                      />
                    </div>
                    {/* Text metadata */}
                    <div className="min-w-0">
                      <div className="text-xs text-[var(--shop-muted)]">
                        {item.brand}
                      </div>
                      <Link 
                        to={`/product/${item.id}`} 
                        title={item.name} className="shop-line-name mt-0.5 hover:underline"
                      >
                        {item.name}
                      </Link>
                      {item.scale && (
                        <div className="text-[10px] text-[var(--shop-muted)] font-semibold uppercase tracking-wider mt-0.5">
                          Scale: {item.scale}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quantity & Price controls Group */}
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--shop-border)] pt-3 xl:justify-end xl:border-t-0 xl:pt-0">
                    {/* Pricing */}
                      <div className="text-left sm:text-right">
                        <div className="mb-0.5 text-xs text-[var(--shop-muted)]">{availability[item.id]?.isPreorder ? 'Pre-order deposit' : 'Line total'}</div>
                        <div className="text-sm font-semibold tabular-nums text-[var(--shop-text)]">
                          ₹{lineAmount(item).toLocaleString('en-IN')}
                        </div>
                      </div>

                    {/* Quantity adjuster */}
                    <div className="flex items-center gap-2">
                      <div className="flex items-center border border-[var(--shop-border)] rounded-xl shop-cart-stepper overflow-hidden">
                        <button
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          disabled={(item.quantity || 1) <= 1}
                          className="shop-step"
                        >
                          <Minus size={15} aria-hidden="true" />
                        </button>
                        <span aria-live="polite" aria-label={`Quantity of ${item.name}`} className="px-2 text-sm font-semibold tabular-nums text-center min-w-[24px]">
                          <span key={item.quantity || 1} className="shop-quantity-value">{item.quantity || 1}</span>
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          disabled={!((item.quantity || 1) < availability[item.id]?.limit)}
                          className="shop-step"
                        >
                          <Plus size={15} aria-hidden="true" />
                        </button>
                      </div>

                      {/* Remove item */}
                      <button
                        onClick={() => removeItem(item.id)}
                        className="shop-step rounded-xl border border-[var(--shop-border)] hover:text-red-300"
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {(item.quantity || 1) > availability[item.id]?.limit && <p className="text-xs text-amber-900 xl:col-span-2">{availability[item.id].limit > 0 ? `Only ${availability[item.id].limit} available. Reduce the quantity to continue.` : 'This model is unavailable. Remove it to continue.'}</p>}
                  {availability[item.id]?.invalidDeposit && <p className="text-xs text-amber-900 xl:col-span-2">The pre-order deposit is unavailable. Remove this model or contact us.</p>}
                </div>
              ))}
            </div>

            {/* Right Side: Order Summary */}
            <aside className="shop-panel shop-order-summary p-4 sm:p-5">
              <h2 className="mb-4 border-b border-[var(--shop-border)] pb-3 text-lg font-semibold">
                Summary
              </h2>
              
              <div className="space-y-4 mb-8">
                <div className="flex justify-between items-center gap-2 text-sm text-[var(--shop-muted)]">
                  <span>Cart contents</span>
                  <span className="font-semibold tabular-nums">
                    {modelCount} {modelCount === 1 ? 'model' : 'models'}{unitCount !== modelCount ? ` · ${unitCount} units` : ''}
                  </span>
                </div>
                
                <div className="flex justify-between items-center gap-2 text-sm text-[var(--shop-muted)] border-b border-[var(--shop-border)] pb-4">
                  <span>Shipping</span>
                  <span className="text-[var(--shop-text)] font-medium">Choose at checkout</span>
                </div>

                <div className="flex justify-between items-end pt-2">
                  <span className="text-sm text-[var(--shop-muted)]">Due at checkout before shipping</span>
                    <span className="text-xl font-semibold tabular-nums">
                      ₹{getSubtotal().toLocaleString('en-IN')}
                    </span>
                </div>
                {laterBalance > 0 && <div className="flex justify-between gap-2 text-sm text-[var(--shop-muted)]">
                  <span>Balance after arrival</span><span className="shrink-0">₹{laterBalance.toLocaleString('en-IN')}</span>
                </div>}
              </div>

              <button
                data-order-tour="checkout"
                disabled={checkingStock || hasInvalidQuantity || hasInvalidDeposit}
                onClick={() => {
                  const user = localStorage.getItem('gk_user');
                  if (!user) {
                    navigate('/account?returnTo=/checkout');
                  } else {
                    navigate('/checkout');
                  }
                }}
                className="shop-purchase w-full rounded-xl py-4 text-sm font-semibold"
              >
                {checkingStock ? 'Checking availability…' : 'Proceed to Checkout'}
              </button>

              <Link
                to={browsingReturnPath()}
                className="w-full block text-center py-3 rounded-xl border border-[var(--shop-border)] hover:border-current text-[var(--shop-muted)] hover:text-[var(--shop-text)] text-xs font-bold uppercase tracking-wider transition-all cursor-pointer mt-3"
              >
                Continue Browsing
              </Link>
            </aside>
          </div>
        )}
      </div>
      <Footer />
    </div>
  )
}
