import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Minus, Plus, Share2 } from 'lucide-react'
import { SiInstagram, SiWhatsapp } from 'react-icons/si'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import ShopProductCard from '../components/common/ShopProductCard'
import PageLoader from '../components/PageLoader'
import { CONTACT, createProductEnquiryUrl } from '../data/content'
import { getCars, getProduct } from '../lib/db'
import ProductPhotoPlaceholder from '../components/common/ProductPhotoPlaceholder'
import { trackProductAnalytics, trackShoppingClick } from '../lib/analytics'
import { addModelToCart, readCart, subscribeCart, writeCart } from '../lib/cart'
import { logError } from '../lib/telemetry'
import { rememberViewedModel } from '../lib/recentlyViewed'
import { trackTourCartAddition } from '../lib/shoppingTour'

function imageUrl(image) {
  if (typeof image === 'string') return image
  return image?.fullUrl || image?.thumbnailUrl || image?.url || image?.src || null
}

function money(value, showZero = false) {
  const number = Number(value)
  return Number.isFinite(number) && (number > 0 || showZero) ? `₹${number.toLocaleString('en-IN')}` : 'Ask for price'
}

function ShareModel({ name }) {
  const [status, setStatus] = useState('')
  const [manualLink, setManualLink] = useState('')
  async function share() {
    const url = new URL(window.location.pathname, window.location.origin)
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url: url.href })
      } else {
        await navigator.clipboard.writeText(url.href)
        setStatus('Product link copied.')
      }
    } catch (error) {
      if (error.name !== 'AbortError') setManualLink(url.href)
    }
  }
  return <div>
    <button type="button" onClick={share} className="shop-back gap-2" aria-label="Share model"><Share2 size={16} aria-hidden="true" /> <span className="hidden lg:inline">Share model</span></button>
    {status && <p role="status" className="text-sm text-[var(--shop-muted)]">{status}</p>}
    {manualLink && <input readOnly aria-label="Product link" value={manualLink} onFocus={event => event.currentTarget.select()} className="shop-field w-full px-3" />}
  </div>
}

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cartMessage, setCartMessage] = useState('')
  const [activeImage, setActiveImage] = useState(null)
  const [failedImage, setFailedImage] = useState(null)
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0)
  const [requestedQuantity, setRequestedQuantity] = useState(1)
  const cartQuantity = useSyncExternalStore(subscribeCart, () => readCart().find(item => item.id === id)?.quantity ?? null)
  const galleryTouchStart = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setRelated(null)
    setError('')
    setRequestedQuantity(readCart().find(item => item.id === id)?.quantity ?? 1)
    setCartMessage('')

    getProduct(id)
      .then((productData) => {
        if (!active) return
        if (!productData) {
          setError('This model could not be found.')
          return
        }
        setProduct(productData)
        rememberViewedModel(productData)
        trackProductAnalytics('view_item', [productData])
        setSelectedVariantIndex(0)
      })
      .catch((err) => {
        if (!active) return
        setError('We could not load this model right now.')
        logError(err.message || 'Product detail load failed', err.stack)
      })
      .finally(() => active && setLoading(false))

    return () => { active = false }
  }, [id])

  useEffect(() => {
    if (product?.id !== id) return
    const controller = new AbortController()
    const { brand, scale, series } = product
    const options = { page: 1, signal: controller.signal }
    const matches = (cars) => cars.filter(car => car.id !== id)
    const relevance = (car) => Number(Boolean(scale && car.scale === scale)) * 2
      + Number(Boolean(series && car.series === series))
    async function loadRelated() {
      const picks = brand
        ? matches(await getCars({ ...options, brand })).sort((a, b) => relevance(b) - relevance(a)).slice(0, 3)
        : []
      if (scale && picks.length < 3 && !controller.signal.aborted) {
        const sameScale = matches(await getCars({ ...options, scale }))
          .filter(car => !picks.some(pick => pick.id === car.id))
          .sort((a, b) => relevance(b) - relevance(a))
        picks.push(...sameScale.slice(0, 3 - picks.length))
      }
      if (!controller.signal.aborted) setRelated({ productId: id, picks })
    }

    void loadRelated().catch(error => {
      if (!controller.signal.aborted) logError(error.message || 'Related models failed to load', error.stack)
    })
    return () => controller.abort()
  }, [id, product])

  const relatedModels = related?.productId === id ? related.picks : []
  const brandLink = product?.brand ? `/marketplace?${new URLSearchParams({ brand: product.brand })}` : null
  const allSameBrand = brandLink && relatedModels.every(car => car.brand?.toLowerCase() === product.brand.toLowerCase())

  const variants = useMemo(() => {
    if (product?.caseVariants?.length) return product.caseVariants
    if (product?.variants?.length) return product.variants
    return [{
      casingType: product?.casingType || product?.casing || 'Box',
      price: product?.price ?? product?.sellingPrice ?? 0,
      poAmount: product?.poAmount || product?.prebookDepositAmount || 0,
      availableStock: product?.availableStock ?? product?.totalStock,
      images: product?.images || (product?.image ? [product.image] : []),
    }]
  }, [product])

  const variant = variants[selectedVariantIndex] || variants[0] || {}

  const images = useMemo(() => {
    const result = []
    const add = (value) => {
      const url = imageUrl(value)
      if (url && !result.includes(url)) result.push(url)
    }
    add(product?.image)
    ;(variant.images || []).forEach(add)
    ;(product?.images || []).forEach(add)
    return result
  }, [product, variant])

  const photoDetails = useMemo(() => {
    const sources = [...(product?.images || []), ...(variant.images || [])]
    return new Map(sources.filter(image => image && typeof image === 'object').map(image => [imageUrl(image), image]))
  }, [product, variant])
  const photoStrip = useRef(null)
  useEffect(() => setActiveImage(images[0] || null), [images])
  useEffect(() => {
    const strip = photoStrip.current
    const selected = strip?.querySelector('[aria-pressed="true"]')
    if (!selected) return
    const viewport = strip.getBoundingClientRect()
    const item = selected.getBoundingClientRect()
    if (item.left < viewport.left) strip.scrollLeft += item.left - viewport.left
    if (item.right > viewport.right) strip.scrollLeft += item.right - viewport.right
  }, [activeImage])

  function selectPhoto(image) {
    if (image === activeImage) return
    trackShoppingClick('product_gallery')
    setActiveImage(image)
  }

  const changeImage = (direction) => {
    if (images.length < 2) return
    const currentIndex = Math.max(0, images.indexOf(activeImage))
    const nextIndex = (currentIndex + direction + images.length) % images.length
    selectPhoto(images[nextIndex])
  }

  const handleGalleryTouchStart = (event) => {
    const touch = event.touches[0]
    galleryTouchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null
  }

  const handleGalleryTouchEnd = (event) => {
    const start = galleryTouchStart.current
    const touch = event.changedTouches[0]
    galleryTouchStart.current = null
    if (!start || !touch || images.length < 2) return
    const deltaX = touch.clientX - start.x
    const deltaY = touch.clientY - start.y
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return
    changeImage(deltaX < 0 ? 1 : -1)
  }

  if (loading) {
    return <div className="shop-page shop-floor shop-warm flex min-h-[100svh] flex-col justify-between pt-16"><Navigation shopFloor activeSection="vault" /><PageLoader label="Loading model…" className="flex-1" /><Footer /></div>
  }

  if (error || !product) {
    return (
      <div className="shop-page shop-floor shop-warm flex min-h-[100svh] flex-col justify-between pt-16">
        <Navigation shopFloor activeSection="vault" />
        <main className="mx-auto my-24 max-w-lg px-6 text-center">
          <p className="text-sm text-[#86868B]">{error || 'This model is no longer available.'}</p>
          <button onClick={() => navigate('/marketplace')} className="mt-6 rounded-full bg-white px-6 py-3 text-xs font-bold text-black">Return to collection</button>
        </main>
        <Footer />
      </div>
    )
  }

  const selectedAvailableStock = variant.availableStock ?? variant.stock ?? product.availableStock ?? product.stock ?? product.totalStock
  const availabilityState = String(product.availabilityState || variant.availabilityState || '').trim().toUpperCase()
  const explicitlySoldOut = product.isSoldOut === true || String(product.isSoldOut).toLowerCase() === 'true'
  const soldOut = availabilityState === 'OUT_OF_STOCK'
    || availabilityState === 'SOLD_OUT'
    || explicitlySoldOut
    || (selectedAvailableStock !== undefined && Number(selectedAvailableStock) <= 0)
  const preOrder = Boolean(product.isPrebook || product.status === 'Pre-Order')
  const eta = String(variant.customerEta ?? '').trim() || String(product.customerEta ?? '').trim()
  const total = Number(variant.price || product.price || product.sellingPrice || 0)
  const deposit = Number(variant.poAmount || product.poAmount || product.prebookDepositAmount || 0)
  const canPurchase = !soldOut && Number(selectedAvailableStock) > 0 && Number.isFinite(total) && total > 0 &&
    (!preOrder || (deposit > 0 && deposit <= total))
  const available = Number(selectedAvailableStock) || 0
  const quantityLimit = Math.max(1, Math.floor(Math.min(available, Number(product.maxQtyPerCustomer) || available)))
  const quantity = Math.min(requestedQuantity, quantityLimit)
  const cartAction = cartQuantity === null ? 'Add to cart' : cartQuantity === quantity ? 'View cart' : 'Update cart'
  const balance = Math.max(0, total - deposit)
  const modelId = product.sku || ''
  const activePhotoIndex = Math.max(0, images.indexOf(activeImage))
  const activePhotoDescription = String(photoDetails.get(activeImage)?.alt || '').trim()
    || `${product.name}, photo ${activePhotoIndex + 1} of ${images.length}`
  const description = product.description?.trim()
  const hasDescription = Boolean(description && description.toLowerCase() !== product.name?.trim().toLowerCase())

  const enquire = () => window.open(
    createProductEnquiryUrl({
      ...product,
      price: total,
      poAmount: deposit,
      casingType: variant.casingType || product.casing,
      availability: soldOut ? 'Sold out' : preOrder ? 'Pre-booking' : 'Available',
      isSoldOut: soldOut,
    }, modelId),
    '_blank',
    'noopener,noreferrer',
  )

  return (
    <div className="shop-page shop-floor shop-warm product-detail-page min-h-[100svh] pt-16">
      <Navigation shopFloor />

      <main className={canPurchase ? `product-with-purchase-bar${preOrder ? ' product-with-preorder-bar' : ''}` : undefined}>
        <div className="shop-wrap hidden pb-3 lg:block">
          <Link to="/marketplace" className="shop-back"><ArrowLeft size={15} aria-hidden="true" /> Back to shop</Link>
        </div>
        <section className="shop-wrap grid gap-5 pb-10 lg:grid-cols-12 lg:gap-8 lg:pt-0!">
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} className="relative min-w-0 self-start lg:col-span-7">
            <div className="shop-panel shop-product-photo product-detail-photo relative flex h-[clamp(190px,56vw,280px)] flex-col overflow-hidden p-3 sm:h-[clamp(280px,44vw,440px)] sm:p-5">
              <button onClick={() => navigate('/marketplace')} aria-label="Back to shop" className="absolute left-4 top-4 z-30 grid h-11 w-11 place-items-center rounded-full border border-[var(--shop-border)] bg-white text-[var(--shop-muted)] backdrop-blur-md transition hover:border-[var(--shop-border)] hover:text-[var(--shop-text)] lg:hidden">
                <ArrowLeft size={16} />
              </button>
              <div
                className="relative z-10 flex min-h-0 w-full flex-1 touch-pan-y select-none items-center justify-center"
                onTouchStart={handleGalleryTouchStart}
                onTouchEnd={handleGalleryTouchEnd}
                onTouchCancel={() => { galleryTouchStart.current = null }}
              >
                {activeImage && activeImage !== failedImage ? (
                  <div key={activeImage} className="model-photo-enter flex max-h-full max-w-full overflow-hidden rounded-xl">
                    <img src={activeImage} alt={activePhotoDescription} onError={() => setFailedImage(activeImage)} draggable="false" className="block max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <ProductPhotoPlaceholder />
                )}
              </div>
            </div>

            <div className="product-gallery-controls relative mt-2 grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[1fr_minmax(0,auto)_1fr]">
              {images.length > 1 && (
                <div ref={photoStrip} role="group" aria-label="Product photos" className="product-gallery-strip flex min-w-0 max-w-full items-center gap-1 overflow-x-auto p-1 sm:col-start-2 sm:gap-2">
                  {images.map((image, index) => (
                    <button key={image} type="button" onClick={() => selectPhoto(image)}
                      className="product-gallery-option grid size-11 shrink-0 grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-lg border bg-white p-1 sm:h-14 sm:w-16"
                      aria-label={`View photo ${index + 1} of ${images.length}`} aria-pressed={activeImage === image}>
                      <img src={photoDetails.get(image)?.thumbnailUrl || photoDetails.get(image)?.mediumUrl || image} alt="" loading="lazy" decoding="async" className="h-full min-h-0 w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
              <div className="col-start-2 row-start-1 justify-self-end sm:col-start-3"><ShareModel key={product.id} name={product.name} /></div>
            </div>
          </motion.div>

          <aside className="min-w-0 self-start px-1 sm:px-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-4">
              {brandLink && (
                <Link to={brandLink} className="shop-back self-start font-semibold" aria-label={`Shop ${product.brand}`}>
                  {product.brand} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
            <h1 className="product-detail-title mt-2 text-[clamp(1.45rem,2.6vw,2.35rem)] font-bold leading-[1.13] tracking-tight [overflow-wrap:anywhere]">{product.name}</h1>
            <p className="mt-2 text-sm text-[var(--shop-muted)]">{product.scale || 'Scale not specified'} · {variant.casingType || product.casing || 'Packaging not specified'}</p>

            {variants.length > 1 && (
              <div className="mt-5">
                <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--shop-muted)]">Choose packaging</div>
                <div className="grid grid-cols-2 gap-2">
                  {variants.map((option, index) => (
                    <button key={index} onClick={() => setSelectedVariantIndex(index)} className={`rounded-2xl border p-3 text-left transition ${selectedVariantIndex === index ? 'border-[var(--shop-accent)] bg-white text-[var(--shop-text)]' : 'border-[var(--shop-border)] bg-[#f1f1f1] text-[var(--shop-muted)] hover:border-[var(--shop-border)]'}`}>
                      <span className="flex items-center justify-between text-xs font-semibold">{option.casingType || option.casing || `Option ${index + 1}`}{selectedVariantIndex === index && <Check size={14} />}</span>
                      <span className={`mt-1 block font-mono text-[10px] ${selectedVariantIndex === index ? 'text-black/60' : 'text-[var(--shop-muted)]'}`}>{money(option.price)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 border-t border-[var(--shop-border)] py-3">
              {product.originalPrice > total && <p className="mb-1 text-sm text-[var(--shop-muted)]"><del>{money(product.originalPrice)}</del> <span className="ml-2 font-semibold text-[var(--shop-accent)]">{product.salePercent}% off</span></p>}
              {preOrder && deposit > 0 ? (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">{soldOut ? 'Sold out · Pre-order' : 'Pre-order'}</span>
                    <p className="text-sm text-[var(--shop-muted)]">{money(total * quantity)} total{quantity > 1 && ` · ${money(total)} each`}</p>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-3 rounded-xl bg-[var(--shop-surface)] p-3" aria-live="polite">
                    <div>
                      <dt className="text-xs text-[var(--shop-muted)]">{canPurchase ? 'Deposit today' : 'Deposit'}</dt>
                      <dd className="mt-1 text-xl font-semibold tabular-nums">{money(deposit * quantity)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--shop-muted)]">Due on arrival</dt>
                      <dd className="mt-1 text-xl font-semibold tabular-nums">{money(balance * quantity, true)}</dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-sm font-semibold text-[var(--shop-muted)]">{soldOut ? 'Sold out' : preOrder ? 'Pre-order' : canPurchase ? `In stock · ${available} left` : 'In stock'}</span>
                  <p aria-live="polite"><strong className="text-3xl font-semibold tabular-nums">{money(total * quantity)}</strong>{quantity > 1 && <span className="ml-2 text-xs text-[var(--shop-muted)]">{money(total)} each</span>}</p>
                </div>
              )}
              {preOrder && <dl className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                <dt className="text-[var(--shop-muted)]">Estimated arrival</dt>
                <dd className="break-words font-semibold">{eta || 'To be confirmed'}</dd>
              </dl>}
              {preOrder && canPurchase && <p className="mt-2 text-sm leading-relaxed text-[var(--shop-muted)]">
                Pay the deposit now and any remaining balance after the model arrives. Delivery is paid separately when you request shipping from My Garage. Arrival estimates can change. See our <Link to="/policies" className="font-semibold underline underline-offset-2">cancellation and refund policy</Link>.
              </p>}
              {canPurchase && <>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold">Quantity</span>
                <div className="product-quantity grid h-[46px] w-32 min-w-0 grid-cols-[44px_1fr_44px] items-center rounded-xl border border-[var(--shop-border)] bg-[#fffdf8] text-center text-sm font-semibold" role="group" aria-label="Quantity" data-order-tour="quantity">
                  <button type="button" aria-label="Decrease quantity" className="grid h-full place-items-center disabled:opacity-35" disabled={quantity === 1} onClick={() => setRequestedQuantity(quantity - 1)}><Minus size={16} aria-hidden="true" /></button>
                  <output aria-live="polite" className="min-w-4 tabular-nums">{quantity}</output>
                  <button type="button" aria-label="Increase quantity" className="grid h-full place-items-center disabled:opacity-35" disabled={quantity >= quantityLimit} onClick={() => setRequestedQuantity(quantity + 1)}><Plus size={16} aria-hidden="true" /></button>
                </div>
                </div>
                <div className="product-purchase-bar grid grid-cols-2 items-center gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(64px+var(--gk-dock-inset))] max-lg:z-[81] max-lg:border-t max-lg:border-[var(--shop-border)] max-lg:bg-[#fffcf6] max-lg:px-2.5 max-lg:py-2 lg:mt-3">
              {preOrder && <p className="col-span-full text-xs leading-snug text-[var(--shop-muted)] lg:hidden">
                {money(deposit * quantity)} deposit · {money(balance * quantity, true)} on arrival · {money(total * quantity)} total
              </p>}
              <Link to="/cart" data-order-tour="add" onClick={event => {
                if (cartQuantity !== null) {
                  if (cartQuantity !== quantity) {
                    writeCart(readCart().map(item => item.id === id ? { ...item, quantity } : item))
                  }
                  return
                }
                const result = addModelToCart({ ...product, image: images[0], price: total }, quantity)
                if (result === 'added') {
                  trackTourCartAddition(id, quantity)
                  trackProductAnalytics('add_to_cart', [{ ...product, quantity }])
                }
                if (result === 'full') {
                  event.preventDefault()
                  setCartMessage('Your cart is full. Remove a model to add another.')
                }
              }} className="shop-secondary product-cart-action grid h-12 w-full place-items-center rounded-xl px-1 py-2 text-center text-sm font-semibold">{cartAction}</Link>
                <Link to={`/checkout?${new URLSearchParams({ buyNow: product.id, quantity })}`}
                  className="shop-purchase product-buy-action grid h-12 place-items-center rounded-xl px-1 text-center text-sm font-semibold">Buy now</Link>
                </div>
              </>}
              {cartMessage && <p className="mt-2 text-sm text-[#8f3020]" role="status">{cartMessage} <Link className="shop-secondary" to="/cart">View cart</Link></p>}
            </div>

            {!canPurchase && <div className="mt-4">
              <div className="mb-3">
                <div className="text-sm font-semibold text-[var(--shop-muted)]">{canPurchase ? 'Questions about this model?' : soldOut ? 'Sold out' : 'Online ordering unavailable'}</div>
                {!canPurchase && <p className="mt-1 text-xs text-[var(--shop-muted)]">{soldOut ? 'This model is out of stock. Ask us about availability.' : 'Contact us to confirm price or availability.'}</p>}
              </div>
            </div>}

            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Ask about this model">
              <span className="mr-1 text-sm text-[var(--shop-muted)]">Have a query?</span>
              <button type="button" onClick={enquire} className="product-contact-icon product-contact-icon--whatsapp" aria-label="Ask on WhatsApp" title="WhatsApp">
                <SiWhatsapp size={19} aria-hidden="true" />
              </button>
              <a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer" className="product-contact-icon product-contact-icon--instagram" aria-label="Open Garage Kings on Instagram" title="Instagram">
                <SiInstagram size={19} aria-hidden="true" />
              </a>
            </div>
          </aside>
        </section>

        {(hasDescription || product.collectorNote) && <div className="shop-wrap space-y-4 border-t border-[var(--shop-border)] pb-6">
          {hasDescription && (
            <section className="max-w-3xl" aria-labelledby="about-model">
              <h2 id="about-model" className="text-lg font-semibold">About this model</h2>
              <p className="mt-2 break-words text-sm leading-relaxed text-[var(--shop-muted)]">{description}</p>
            </section>
          )}
          {product.collectorNote && <section className="collector-note max-w-3xl">
            <h2 className="font-semibold">Why we picked it</h2>
            <p>{product.collectorNote}</p>
          </section>}
        </div>}

        {relatedModels.length > 0 && (
          <section className="shop-wrap border-t border-[var(--shop-border)] py-8 lg:py-10">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{allSameBrand ? `More from ${product.brand}` : 'Related models'}</h2>
              <Link to={brandLink || '/marketplace'} className="shop-secondary">
                {brandLink ? `Shop ${product.brand}` : 'Browse models'} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="shop-grid shop-related-grid" data-count={relatedModels.length}>{relatedModels.map((car, index) => (
              <ShopProductCard key={car.id} product={car} className={index === 2 ? 'shop-related-third' : ''} />
            ))}</div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}
