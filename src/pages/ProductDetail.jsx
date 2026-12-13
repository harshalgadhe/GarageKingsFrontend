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
import { trackProductAnalytics } from '../lib/analytics'
import { addModelToCart, readCart, subscribeCart } from '../lib/cart'
import { logError } from '../lib/telemetry'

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
    <button type="button" onClick={share} className="shop-back gap-2"><Share2 size={16} aria-hidden="true" /> Share model</button>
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
  const inCart = useSyncExternalStore(subscribeCart, () => readCart().some(item => item.id === id))
  const galleryTouchStart = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setRelated(null)
    setError('')
    setRequestedQuantity(1)
    setCartMessage('')

    getProduct(id)
      .then((productData) => {
        if (!active) return
        if (!productData) {
          setError('This model could not be found.')
          return
        }
        setProduct(productData)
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
    const options = { page: 1, limit: 12, signal: controller.signal }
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

  useEffect(() => setActiveImage(images[0] || null), [images])

  const changeImage = (direction) => {
    if (images.length < 2) return
    const currentIndex = Math.max(0, images.indexOf(activeImage))
    const nextIndex = (currentIndex + direction + images.length) % images.length
    setActiveImage(images[nextIndex])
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
  const balance = Math.max(0, total - deposit)
  const modelId = product.sku || ''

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

  const facts = [
    ['Brand', product.brand || 'Not specified'],
    ['Model ID', modelId || 'Not specified'],
  ]

  return (
    <div className="shop-page shop-floor shop-warm min-h-[100svh] pt-16">
      <Navigation shopFloor />

      <main>
        <section className="shop-wrap grid gap-5 pb-10 lg:grid-cols-12 lg:gap-8">
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} className="relative min-w-0 self-start lg:col-span-7">
            <div className={`shop-panel shop-product-photo relative flex h-[clamp(190px,58vw,280px)] sm:h-[clamp(290px,65vw,580px)] flex-col overflow-hidden p-4 sm:p-6 ${images.length > 1 ? 'lg:pl-28' : ''}`}>
              <button onClick={() => navigate('/marketplace')} aria-label="Back to shop" className="absolute left-4 top-4 z-30 grid h-11 w-11 place-items-center rounded-full border border-[var(--shop-border)] bg-white text-[var(--shop-muted)] backdrop-blur-md transition hover:border-[var(--shop-border)] hover:text-[var(--shop-text)] lg:hidden">
                <ArrowLeft size={16} />
              </button>
              {(soldOut || preOrder) && (
                <div className="relative z-20 flex w-full shrink-0 justify-end pb-4 lg:justify-start">
                  <span className={`rounded-full px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] ${soldOut ? 'bg-[#FF453A]/12 text-[#8f3020]' : 'bg-[#E1BD65]/12 text-[#8f3020]'}`}>
                    {soldOut ? 'Sold out' : 'Pre-booking'}
                  </span>
                </div>
              )}

              <div
                className="relative z-10 flex min-h-0 w-full flex-1 touch-pan-y select-none items-center justify-center"
                onTouchStart={handleGalleryTouchStart}
                onTouchEnd={handleGalleryTouchEnd}
                onTouchCancel={() => { galleryTouchStart.current = null }}
              >
                {activeImage && activeImage !== failedImage ? (
                  <div key={activeImage} className="model-photo-enter flex max-h-full max-w-full overflow-hidden rounded-xl">
                    <img src={activeImage} alt={`${product.brand || ''} ${product.name}`} onError={() => setFailedImage(activeImage)} draggable="false" className="block max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <ProductPhotoPlaceholder />
                )}
              </div>
            </div>

            <div className="flex justify-end"><ShareModel key={product.id} name={product.name} /></div>

            {images.length > 1 && (
              <div role="group" aria-label="Product photos" className="mt-1 flex min-w-0 gap-2 overflow-x-auto pb-1 lg:absolute lg:left-5 lg:top-5 lg:z-30 lg:mt-0 lg:max-h-[calc(100%_-_2.5rem)] lg:w-20 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:rounded-2xl lg:bg-white lg:p-2">
                {images.map((image, index) => (
                  <button key={image} onClick={() => setActiveImage(image)} className={`size-11 shrink-0 overflow-hidden rounded-2xl border bg-[#f1f1f1] p-1.5 transition lg:h-16 lg:w-16 ${activeImage === image ? 'border-[#E1BD65]' : 'border-[var(--shop-border)] opacity-60 hover:opacity-100'}`} aria-label={`View image ${index + 1}`} aria-pressed={activeImage === image}>
                    <img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          <motion.aside initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} className="min-w-0 self-start px-1 sm:px-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-4">
              {brandLink && (
                <Link to={brandLink} className="shop-back self-start font-semibold" aria-label={`Shop ${product.brand}`}>
                  {product.brand} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
              <button onClick={() => navigate('/marketplace')} className="hidden items-center gap-2 rounded-full border border-[var(--shop-border)] px-3 py-2 text-[10px] font-semibold text-[var(--shop-muted)] transition hover:border-[var(--shop-border)] hover:text-[var(--shop-text)] lg:flex"><ArrowLeft size={13} /> Back to shop</button>
            </div>
            <h1 className="shop-heading mt-2">{product.name}</h1>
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

            <div className="mt-3 border-y border-[var(--shop-border)] py-3">
              {product.originalPrice > total && <p className="mb-1 text-sm text-[var(--shop-muted)]"><del>{money(product.originalPrice)}</del> <span className="ml-2 font-semibold text-[var(--shop-accent)]">{product.salePercent}% off</span></p>}
              {preOrder && deposit > 0 ? (
                <div>
                  <div className="flex items-end justify-between gap-4">
                    <div><div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--shop-muted)]">Pre-booking</div><span className="mt-1 block text-sm text-[var(--shop-muted)]">Total model price</span></div>
                    <strong className="text-3xl font-semibold text-[var(--shop-text)]">{money(total)}</strong>
                  </div>
                  <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-2xl border border-[var(--shop-border)] bg-white/[0.025]">
                    <div className="border-r border-[var(--shop-border)] p-3.5">
                      <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--shop-muted)]">Deposit today</div>
                      <div className="mt-1.5 text-lg font-semibold text-[var(--shop-muted)]">{money(deposit)}</div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--shop-muted)]">Balance after arrival</div>
                      <div className="mt-1.5 text-lg font-semibold text-[var(--shop-muted)]">{money(balance, true)}</div>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[10px] leading-relaxed text-[var(--shop-muted)]">The PO amount reserves the model and is included in the total price. The balance is payable when the model arrives.</p>
                </div>
              ) : (
                <div className="flex items-end justify-between gap-4"><span className="text-sm font-semibold text-[var(--shop-muted)]">{soldOut ? 'Sold out' : preOrder ? 'Pre-order' : 'In stock'}</span><strong className="text-3xl font-semibold text-[var(--shop-text)]">{money(total)}</strong></div>
              )}
              {canPurchase && <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">Quantity</span>
                <div className="shop-card__action shop-card-stepper mt-0" role="group" aria-label="Quantity">
                  <button type="button" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setRequestedQuantity(quantity - 1)}><Minus size={16} aria-hidden="true" /></button>
                  <output aria-live="polite" className="tabular-nums">{quantity}</output>
                  <button type="button" aria-label="Increase quantity" disabled={quantity >= quantityLimit} onClick={() => setRequestedQuantity(quantity + 1)}><Plus size={16} aria-hidden="true" /></button>
                </div>
              </div>}
              {canPurchase && <div className="mt-4 grid grid-cols-2 gap-2">
              <Link to="/cart" onClick={event => {
                const result = addModelToCart({ ...product, image: images[0], price: total }, quantity)
                if (result === 'added') {
                  trackProductAnalytics('add_to_cart', [{ ...product, quantity }])
                }
                if (result === 'full') {
                  event.preventDefault()
                  setCartMessage('Your cart is full. Remove a model to add another.')
                }
              }} className="shop-secondary grid min-h-12 place-items-center rounded-xl px-2 py-3 text-center text-sm font-semibold">{inCart ? 'View cart' : 'Add to cart'}</Link>
              <Link to={`/checkout?${new URLSearchParams({ buyNow: product.id, quantity })}`} className="shop-purchase grid min-h-12 place-items-center rounded-xl px-2 py-3 text-center text-sm font-semibold">Buy now</Link>
              </div>}
              {cartMessage && <p className="mt-2 text-sm text-[#8f3020]" role="status">{cartMessage} <Link className="shop-secondary" to="/cart">View cart</Link></p>}
              {preOrder && <dl className="mt-4 rounded-xl bg-[var(--shop-surface)] px-4 py-3">
                <dt className="text-xs text-[var(--shop-muted)]">Estimated arrival</dt>
                <dd className="mt-1 break-words text-sm font-medium">{eta || 'To be confirmed'}</dd>
              </dl>}
              {canPurchase && <p className="mt-2 text-sm leading-relaxed text-[var(--shop-muted)]">Submitting your order reserves stock. {preOrder ? 'Request shipping from My Garage once the model arrives and the balance is paid.' : 'Choose Ship now or keep the model in My Garage and request shipping when you’re ready.'}</p>}
            </div>

            {product.collectorNote && <section className="collector-note mt-4">
              <h2 className="font-semibold">Why we picked it</h2>
              <p>{product.collectorNote}</p>
            </section>}


            <dl className="mt-3 grid grid-cols-2 gap-x-4 border-b border-[var(--shop-border)] pb-2">
              {facts.map(([label, value]) => (
                <div key={label} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 py-2 text-xs">
                  <dt className="text-[var(--shop-muted)]">{label}</dt>
                  <dd className="min-w-0 truncate font-semibold" title={String(value)}>{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-4">
              <div className="mb-3">
                <div className="text-sm font-semibold text-[var(--shop-muted)]">{canPurchase ? 'Questions about this model?' : soldOut ? 'Sold out' : 'Online ordering unavailable'}</div>
                {!canPurchase && <p className="mt-1 text-xs text-[var(--shop-muted)]">{soldOut ? 'This model is out of stock. Ask us about availability.' : 'Contact us to confirm price or availability.'}</p>}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button onClick={enquire} className="flex items-center justify-center gap-2 rounded-full border border-[var(--shop-border)] bg-white/[0.045] px-5 py-3 text-xs font-semibold text-[var(--shop-muted)] transition hover:bg-white hover:text-black"><SiWhatsapp size={18} className="text-[#25D366]" /> {soldOut ? 'Enquire on WhatsApp' : 'WhatsApp'}</button>
                <a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full border border-[var(--shop-border)] bg-white/[0.045] px-5 py-3 text-xs font-semibold text-[var(--shop-muted)] transition hover:bg-white hover:text-black"><SiInstagram size={17} className="text-[#E1306C]" /> Instagram</a>
              </div>
            </div>

          </motion.aside>
        </section>

        {product.description && product.description.trim().toLowerCase() !== product.name?.trim().toLowerCase() && (
          <section className="mx-auto max-w-4xl px-6 py-14 text-left md:py-18">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--shop-muted)]">About this model</div>
            <p className="mt-5 max-w-3xl text-lg leading-relaxed tracking-[-0.015em] text-[var(--shop-muted)] md:text-xl">{product.description}</p>
          </section>
        )}

        {relatedModels.length > 0 && (
          <section className="mx-auto max-w-[1440px] border-t border-[var(--shop-border)] px-4 py-16 sm:px-6 lg:px-12 lg:py-24">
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
