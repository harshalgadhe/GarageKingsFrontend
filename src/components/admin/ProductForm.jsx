import AdminDataGate from './AdminDataGate';
import React, { useState, useEffect } from 'react';
import { Upload, X, Check, Eye, Layers, Star } from 'lucide-react';
import { checkProductSkuAvailability, getCatalogLookups, uploadImageToStorage } from '../../lib/db';
import ShopProductCard from '../common/ShopProductCard';
import SearchableSelect from './SearchableSelect';

function resolveImageUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function ProductForm({
  productId = null,
  initialData = null,
  onSave,
  onCancel,
  creatorEmail
}) {
  // Shared Product Information
  const [brand, setBrand] = useState('Mini GT');
  const [brandOptions, setBrandOptions] = useState([]);
  const [scaleOptions, setScaleOptions] = useState([]);
  const [seriesOptions, setSeriesOptions] = useState([]);
  const [casingOptions, setCasingOptions] = useState([]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [tagOptions, setTagOptions] = useState([]);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [scale, setScale] = useState('1:64');
  const [series, setSeries] = useState('');
  const [category, setCategory] = useState('');
  const [packSize, setPackSize] = useState('');
  const [modelFamilyId, setModelFamilyId] = useState('');
  const [verifiedCost, setVerifiedCost] = useState('');
  const [description, setDescription] = useState('');
  const [tag, setTag] = useState('None');
  const [subtags, setSubtags] = useState([]);
  const [subtagInput, setSubtagInput] = useState('');

  // Single Casing Type, Pricing & Stock
  const [casingType, setCasingType] = useState('Blister');
  const [price, setPrice] = useState('');
  const [availableStock, setAvailableStock] = useState(0);
  const [poAmount, setPoAmount] = useState('');

  // Images
  const [images, setImages] = useState([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Pre-Booking / PO Order
  const [isPrebook, setIsPrebook] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [arrivalDate, setArrivalDate] = useState(''); // String: e.g. "Q3 2026"

  const [validationError, setValidationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [optionsRetry, setOptionsRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setOptionsLoading(true); setOptionsError('');
    getCatalogLookups().then((lookups) => {
      if (!active) return;
      setBrandOptions(lookups.brands || []);
      setScaleOptions(lookups.scales || []);
      setSeriesOptions(lookups.series || []);
      setCasingOptions(lookups.casingTypes || []);
      setCategoryOptions(lookups.categories || []);
      setTagOptions(['None', ...(lookups.tags || [])]);
    }).catch(() => { if (active) setOptionsError('Catalog options could not be loaded. Please try again.'); }).finally(() => { if (active) setOptionsLoading(false); });
    return () => { active = false; };
  }, [optionsRetry]);

  const handleAddSubtag = () => {
    const val = subtagInput.trim();
    if (!val) return;
    if (subtags.length >= 5) return;
    if (!subtags.includes(val)) {
      setSubtags(prev => [...prev, val]);
    }
    setSubtagInput('');
  };

  // Populate form or reset cleanly when initialData changes
  useEffect(() => {
    if (initialData) {
      const b = initialData.brand || initialData.carBrand || 'Mini GT';
      setBrand(b);

      setSku(initialData.sku || '');
      setName(initialData.name || '');
      setScale(initialData.scale || '1:64');
      setSeries(initialData.series || '');
      setCategory(initialData.category || '');
      setPackSize(initialData.packSize ?? '');
      setModelFamilyId(initialData.modelFamilyId || '');
      setVerifiedCost(initialData.costVerifiedAt ? initialData.purchasePrice ?? '' : '');
      setDescription(initialData.description || '');
      setTag(initialData.tag || initialData.grade || 'None');
      const initialSubtags = Array.isArray(initialData.subtags) && initialData.subtags.length > 0
        ? initialData.subtags
        : (Array.isArray(initialData.tags) ? initialData.tags : []);
      setSubtags(initialSubtags.filter(t => t && String(t).toLowerCase() !== 'none').slice(0, 5));
      setSubtagInput('');

      setIsPrebook(initialData.isPrebook || initialData.status === 'Pre-Order' || false);
      setIsFeatured(Boolean(initialData.isFeatured));
      setArrivalDate(
        initialData.customerEta ??
        initialData.arrivalDate ??
        initialData.releaseDate ??
        initialData.variants?.[0]?.customerEta ??
        ''
      );

      // Hydrate single casing type
      const v0 = Array.isArray(initialData.variants) && initialData.variants[0];
      const rawCasing = (initialData.casing || initialData.casingType || v0?.casing || 'Blister');
      const casingCap = rawCasing.charAt(0).toUpperCase() + rawCasing.slice(1).toLowerCase();
      setCasingType(casingCap);

      setPrice(initialData.price ?? initialData.sellingPrice ?? v0?.sellingPrice ?? '');
      setAvailableStock(initialData.availableStock ?? initialData.totalStock ?? v0?.availableStock ?? 0);
      setPoAmount(initialData.prebookDepositAmount ?? initialData.poAmount ?? v0?.prebookDepositAmount ?? '');

      // Extract all images
      const allImgs = [];
      if (initialData.image) {
        const resolved = resolveImageUrl(initialData.image);
        if (resolved && !allImgs.includes(resolved)) allImgs.push(resolved);
      }
      if (Array.isArray(initialData.images)) {
        initialData.images.forEach(img => {
          const raw = typeof img === 'string' ? img : (img?.fullUrl || img?.thumbnailUrl || img?.url || img?.src);
          const resolved = resolveImageUrl(raw);
          if (resolved && !allImgs.includes(resolved)) allImgs.push(resolved);
        });
      }
      setImages(allImgs);
    } else {
      // RESET TO CLEAN DEFAULTS FOR NEW PRODUCT
      setBrand('Mini GT');
      setSku('');
      setName('');
      setScale('1:64');
      setSeries('');
      setCategory('');
      setPackSize('');
      setModelFamilyId('');
      setVerifiedCost('');
      setDescription('');
      setTag('None');
      setSubtags([]);
      setSubtagInput('');

      setCasingType('Blister');
      setPrice('');
      setAvailableStock(0);
      setPoAmount('');
      setImages([]);

      setIsPrebook(false);
      setIsFeatured(false);
      setArrivalDate('');
    }
  }, [initialData]);

  // Image Upload Handlers
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setIsUploading(true);
    setValidationError('');

    try {
      const currentSku = sku.trim();
      if (!currentSku) {
        setValidationError('Enter a unique SKU before uploading product images.');
        return;
      }
      const skuCheck = await checkProductSkuAvailability(currentSku, initialData?.id);
      if (!skuCheck.available) {
        const conflictName = skuCheck.conflict?.productName;
        setValidationError(`SKU "${skuCheck.sku || currentSku}" is already assigned${conflictName ? ` to ${conflictName}` : ' to another product'}. Open that product to update it before uploading more images.`);
        return;
      }

      const uploaded = await Promise.all(files.map(f => uploadImageToStorage(f)));
      const valid = uploaded.filter(Boolean);
      if (valid.length > 0) {
        setImages(prev => {
          const copy = [...prev];
          valid.forEach(url => { if (!copy.includes(url)) copy.push(url); });
          return copy;
        });
      }
    } catch (err) {
      console.error("Image upload error:", err);
      setValidationError("Failed to upload image. Please check connection and try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    if (!images.includes(url)) {
      setImages(prev => [...prev, url]);
    }
    setImageUrlInput('');
  };

  const handleRemoveImage = (imgIndex) => {
    setImages(prev => prev.filter((_, idx) => idx !== imgIndex));
  };

  const handleSetCoverImage = (imgIndex) => {
    if (imgIndex <= 0 || imgIndex >= images.length) return;
    setImages(prev => {
      const copy = [...prev];
      const [selected] = copy.splice(imgIndex, 1);
      copy.unshift(selected);
      return copy;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const finalBrand = brand;
    if (!brandOptions.includes(finalBrand) || !scaleOptions.includes(scale) || !seriesOptions.includes(series) || !casingOptions.includes(casingType) || !categoryOptions.includes(category)) {
      setValidationError('Choose Brand, Scale, Series, Packaging and Category from the configured catalog options.');
      return;
    }
    const userSku = sku.trim();
    if (!userSku) {
      setValidationError('SKU ID is required and must be unique.');
      return;
    }

    if (!price || Number(price) <= 0) {
      setValidationError('Please enter a valid product price.');
      return;
    }

    setValidationError('');
    setIsSubmitting(true);

    try {
      const skuCheck = await checkProductSkuAvailability(userSku, initialData?.id);
      if (!skuCheck.available) {
        const conflictName = skuCheck.conflict?.productName;
        setValidationError(`SKU "${skuCheck.sku || userSku}" is already assigned${conflictName ? ` to ${conflictName}` : ' to another product'}. Open that product to update it, or use a different SKU.`);
        return;
      }

      const rawArrivalDateStr = arrivalDate.trim();

      const finalDescription = description.trim();
      const finalCasing = (casingType || 'Blister').charAt(0).toUpperCase() + (casingType || 'Blister').slice(1).toLowerCase();
      const mainPrice = Number(price);
      const poDepositAmount = isPrebook ? Number(poAmount || 0) : 0;
      const mainStock = Number(availableStock ?? 10);
      const primaryImage = images[0] || '';

      const singleProductPayload = {
        name: name.trim(),
        brand: finalBrand,
        scale: scale,
        description: finalDescription,
        price: mainPrice,
        sellingPrice: mainPrice,
        sku: userSku,
        category,
        packSize: packSize === '' ? null : Number(packSize),
        modelFamilyId: modelFamilyId || null,
        ...(verifiedCost !== '' ? { purchasePrice: Number(verifiedCost), costVerified: true } : {}),
        series,
        casing: finalCasing,
        casingType: finalCasing,
        casingTypes: [finalCasing],
        tag: (tag && tag !== 'None') ? tag : null,
        subtags: subtags,
        tags: subtags,
        availableStock: mainStock,
        stock: mainStock,
        totalStock: mainStock,
        image: primaryImage,
        images: images,
        isPrebook: isPrebook,
        isFeatured: isFeatured,
        status: isPrebook ? 'Pre-Order' : 'Published',
        poAmount: poDepositAmount,
        prebookDepositAmount: poDepositAmount,
        customerEta: rawArrivalDateStr,
        arrivalDate: rawArrivalDateStr || null,
        releaseDate: rawArrivalDateStr || null,
        variants: [
          {
            casing: finalCasing,
            casingType: finalCasing,
            sku: userSku,
            name: `${name.trim()} (${finalCasing})`,
            price: mainPrice,
            sellingPrice: mainPrice,
            poAmount: poDepositAmount,
            availableStock: mainStock,
            stock: mainStock,
            totalStock: mainStock,
            images: images
          }
        ]
      };

      await onSave(singleProductPayload);
    } catch (err) {
      console.error('Save product error:', err);
      setValidationError(err.message || 'Failed to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminDataGate loading={optionsLoading} error={optionsError} label="Loading product editor…" onRetry={() => { setOptionsLoading(true); setOptionsRetry(value => value + 1); }}>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* â”€â”€ LEFT: PRODUCT FORM (7 cols) â”€â”€ */}
      <form onSubmit={handleSubmit} className="min-w-0 lg:col-span-7 space-y-6 text-xs text-[var(--shop-text)]">
        {validationError && (
          <div role="alert" className="bg-red-500/10 border border-red-500/30 text-[var(--shop-accent)] p-3 rounded-xl text-xs font-semibold">
            {validationError}
          </div>
        )}

        {/* Selling mode determines the fields below. */}
        <div className="bg-[var(--shop-surface)] border border-[var(--shop-border)] p-4 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="product-preorder" className="text-xs font-bold text-[var(--shop-text)] block">Pre-order (PO)</label>
              <span className="text-[10px] text-[var(--shop-muted)] block">{isPrebook ? 'Customers pay a deposit now and the balance after arrival.' : 'Ready-to-ship model. Customers pay the full price.'}</span>
            </div>
            <label className="relative inline-flex min-h-11 min-w-11 shrink-0 items-center cursor-pointer">
              <input
                id="product-preorder"
                type="checkbox"
                checked={isPrebook}
                onChange={e => setIsPrebook(e.target.checked)}
                className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
              <div className="relative w-11 h-6 border border-[var(--shop-border)] bg-[var(--shop-border)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--shop-accent)] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--shop-accent)]"></div>
            </label>
          </div>


        </div>


        {/* SHARED PRODUCT DETAILS */}
        <div className="bg-[var(--shop-surface)] border border-[var(--shop-border)] p-4 rounded-xl space-y-4">
          <h4 className="text-xs font-black uppercase text-[var(--shop-accent)] tracking-wider flex items-center gap-1.5">
            Model information
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Brand */}
            <div>
              <SearchableSelect
                label="Brand"
                required
                value={brand}
                onChange={setBrand}
                options={brandOptions}
              />
            </div>

            {/* Scale */}
            <div>
              <SearchableSelect
                label="Scale"
                required
                value={scale}
                onChange={setScale}
                options={scaleOptions}
              />
            </div>

            <div>
              <SearchableSelect
                label="Category"
                required
                value={category}
                onChange={setCategory}
                options={categoryOptions}
              />
            </div>

            {/* SKU ID */}
            <div>
              <label htmlFor="product-sku" className="block text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest mb-1">
                SKU ID / Code *
              </label>
              <input
                type="text"
                placeholder="e.g. MGT00652-L"
                id="product-sku"
                value={sku}
                onChange={e => setSku(e.target.value)}
                className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-2 text-xs text-[var(--shop-text)] font-mono focus:outline-none focus:border-[var(--shop-accent)]"
                required
              />
            </div>

            <div>
              <SearchableSelect
                label="Series"
                required
                value={series}
                onChange={setSeries}
                options={seriesOptions}
              />
            </div>

            {/* Product Name */}
            <div className="md:col-span-2">
              <label htmlFor="product-name" className="block text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest mb-1">
                Product Name / Casting Title *
              </label>
              <input
                type="text"
                placeholder="e.g. Nissan Skyline GT-R (R34) Nismo Z-Tune"
                id="product-name"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-2 text-xs text-[var(--shop-text)] focus:outline-none focus:border-[var(--shop-accent)]"
                required
              />
            </div>

            {/* Main Badge / Tag */}
            <div>
              <SearchableSelect
                label="Main Badge / Tag"
                value={tag}
                onChange={setTag}
                options={tagOptions}
              />
            </div>

            {/* Subtags (Up to 5) */}
            <div className="md:col-span-2">
              <label className="block text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest mb-1">
                Subtags (Up to 5)
              </label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <SearchableSelect
                    label=""
                    value={subtagInput}
                    onChange={setSubtagInput}
                    options={tagOptions.filter(option => option !== 'None' && !subtags.includes(option))}
                    disabled={subtags.length >= 5}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddSubtag}
                  disabled={subtags.length >= 5 || !subtagInput.trim()}
                  className="px-3 py-2 bg-[#ff5500]/10 hover:bg-[#ff5500]/20 text-[var(--shop-accent)] border border-[#ff5500]/30 font-bold text-xs rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                >
                  + Add
                </button>
              </div>
              {subtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {subtags.map((st, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[9.5px] font-black uppercase tracking-wider bg-[var(--shop-surface)] text-amber-400 border border-[var(--shop-border)]">
                      {st}
                      <button
                        type="button"
                        onClick={() => setSubtags(prev => prev.filter((_, i) => i !== idx))}
                        className="text-[var(--shop-muted)] hover:text-red-400 cursor-pointer text-xs leading-none"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="md:col-span-3">
              <label className="block text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest mb-1">
                Description / Notes
              </label>
              <textarea
                rows={2}
                placeholder="Casting details, specifications, packaging condition..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-2 text-xs text-[var(--shop-text)] focus:outline-none focus:border-[var(--shop-accent)]"
              />
            </div>
          </div>
        </div>

        {/* SINGLE CASING TYPE, PRICING & STOCK */}
        <div className="bg-[var(--shop-surface)] border border-[var(--shop-border)] p-4 rounded-xl space-y-4">
          <h4 className="text-xs font-black uppercase text-[var(--shop-accent)] tracking-wider flex items-center gap-1.5">
            <Layers size={14} /> Packaging, price &amp; quantity
          </h4>

          <details className="rounded-lg border border-[var(--shop-border)] p-3">
            <summary className="cursor-pointer py-2 font-semibold">Optional reporting details</summary>
            <p className="my-2 text-[var(--shop-muted)]">Leave unknown values blank. For a 5-car set, enter 5. Use the same group ID only for identical models sold in different packaging. Cost is what you paid for the whole pack.</p>
            <div className="grid gap-3 md:grid-cols-2">
              <label>Cars per pack<input type="number" min="1" max="10000" step="1" value={packSize} onChange={e=>setPackSize(e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--shop-border)] bg-[var(--shop-surface)] p-3"/></label>
              <label>Packaging group ID<input maxLength="100" pattern="[a-zA-Z0-9_-]+" value={modelFamilyId} onChange={e=>setModelFamilyId(e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--shop-border)] bg-[var(--shop-surface)] p-3"/></label>
              <label>Confirmed cost per pack (₹ · private)<input type="number" min="0.01" step="0.01" value={verifiedCost} onChange={e=>setVerifiedCost(e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--shop-border)] bg-[var(--shop-surface)] p-3"/></label>
            </div>
          </details>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Casing Type */}
            <div>
              <SearchableSelect
                label="Casing Type"
                required
                value={casingType}
                onChange={setCasingType}
                options={casingOptions}
              />
            </div>

            {/* Price */}
            <div>
              <label htmlFor="product-price" className="block text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest mb-1">
                Full model price (₹) *
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 1499"
                id="product-price"
                value={price}
                onChange={e => setPrice(e.target.value)}
                className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-2 text-xs text-[var(--shop-text)] font-mono font-bold focus:outline-none focus:border-[var(--shop-accent)]"
                required
              />
            </div>

            {/* Available Stock */}
            <div>
              <label htmlFor="product-quantity" className="block text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest mb-1">
                {isPrebook ? 'Pre-order quantity' : 'Stock quantity'} *
              </label>
              <input
                type="number"
                min="0"
                id="product-quantity"
                value={availableStock}
                onChange={e => setAvailableStock(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-2 text-xs text-[var(--shop-text)] font-mono focus:outline-none focus:border-[var(--shop-accent)]"
                required
              />
              <p className="mt-1 text-xs text-[var(--shop-muted)]">Enter the quantity customers can order. At zero, the model is hidden when sold-out models are disabled.</p>
            </div>

            {/* PO Deposit Amount if Prebook */}
            {isPrebook && (
              <div className="md:col-span-3">
                <label htmlFor="product-deposit" className="block text-[10px] font-bold text-[var(--shop-accent)] uppercase tracking-widest mb-1">
                  Deposit due today (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  max={price || undefined}
                  step="0.01"
                  placeholder="e.g. 500"
                  id="product-deposit"
                value={poAmount}
                  onChange={e => setPoAmount(e.target.value)}
                  className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-2 text-xs text-[var(--shop-text)] font-mono font-bold focus:outline-none focus:border-[var(--shop-accent)]"
                />
              </div>
            )}
          {isPrebook && <div className="md:col-span-3 pt-3 border-t border-[var(--shop-border)]">
            <label htmlFor="product-customer-eta" className="mb-1 block text-sm font-semibold text-[var(--shop-text)]">
              Estimated arrival
            </label>
            <input
              id="product-customer-eta"
              type="text"
              placeholder="e.g. August 2027 or Q3 2027"
              aria-describedby="product-customer-eta-help"
              value={arrivalDate}
              onChange={e => setArrivalDate(e.target.value)}
              className="shop-field w-full px-3"
            />
            <p id="product-customer-eta-help" className="mt-1 text-xs text-[var(--shop-muted)]">
              Shows as Estimated arrival on the product page. Leave blank if the estimate is unknown.
            </p>
          </div>}
            {isPrebook && <p className="md:col-span-3 text-xs text-[var(--shop-muted)]" role="status">
              {Number(poAmount) > 0 && Number(poAmount) <= Number(price)
                ? `Balance after arrival: ₹${(Number(price) - Number(poAmount)).toLocaleString('en-IN')}.`
                : 'Add a valid deposit to enable online pre-orders. You can still save an incomplete model to finish later.'}
            </p>}
          </div>
        </div>

        {/* PRODUCT IMAGES UPLOAD & INPUT */}
        <div className="bg-[var(--shop-surface)] border border-[var(--shop-border)] p-4 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold text-[var(--shop-muted)] uppercase tracking-widest block">
              Product Images
            </label>
            <span className="text-[9px] text-[var(--shop-muted)]">Upload files or paste image URLs</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label className="px-3 py-1.5 rounded-lg bg-[var(--shop-surface)] hover:bg-[var(--shop-surface)] border border-[var(--shop-border)] text-[var(--shop-text)] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0">
              <Upload size={12} className="text-[var(--shop-accent)]" />
              {isUploading ? 'Uploading...' : 'Upload Images'}
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileUpload}
                disabled={isUploading}
                className="hidden"
              />
            </label>

            <div className="flex min-w-0 flex-1 gap-2">
              <input
                type="url"
                placeholder="Paste image URL..."
                value={imageUrlInput}
                onChange={e => setImageUrlInput(e.target.value)}
                className="min-w-0 flex-1 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--shop-text)] focus:outline-none focus:border-[var(--shop-accent)]"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="px-3 py-1.5 rounded-lg bg-[var(--shop-surface)] hover:bg-[var(--shop-surface)] border border-[var(--shop-border)] text-[var(--shop-text)] font-bold text-xs cursor-pointer"
              >
                Add URL
              </button>
            </div>
          </div>

          {/* Image Thumbnails */}
          {images && images.length > 0 ? (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-1">
              {images.map((imgUrl, imgIdx) => (
                <div key={imgIdx} className="relative aspect-square rounded-lg overflow-hidden border border-[var(--shop-border)] bg-[var(--shop-surface)] group">
                  <img src={imgUrl} alt="" className="w-full h-full object-contain p-1" />
                  {imgIdx === 0 ? (
                    <span className="absolute top-1 left-1 bg-[#ff5500] text-black text-[7.5px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider shadow">
                      Cover
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetCoverImage(imgIdx)}
                      className="absolute top-1 left-1 bg-black/80 hover:bg-[#ff5500] text-[var(--shop-text)] hover:text-black text-[7px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                      title="Set as cover image"
                    >
                      Make Cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(imgIdx)}
                    className="absolute top-1 right-1 p-1 bg-black/80 hover:bg-red-500 text-[var(--shop-text)] rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-3 border border-dashed border-[var(--shop-border)] rounded-lg text-[var(--shop-muted)] text-[10px]">
              No images added for this product yet.
            </div>
          )}
        </div>

        {/* PRE-BOOKING / PO RELEASE SECTION */}
        <div className="rounded-xl border border-[#E1BD65]/20 bg-[#E1BD65]/[0.045] p-4">
          <div className="flex items-center justify-between gap-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#E1BD65]/20 bg-[#E1BD65]/10 text-[#805d23]">
                <Star size={15} fill={isFeatured ? 'currentColor' : 'none'} />
              </span>
              <div>
                <label htmlFor="featured-product" className="block text-xs font-bold text-[var(--shop-text)]">Feature on homepage</label>
                <span className="mt-1 block max-w-md text-[10px] leading-4 text-[var(--shop-muted)]">Makes this the main model in the homepage collection preview. Selecting it replaces the previously featured model.</span>
              </div>
            </div>
            <label className="relative inline-flex shrink-0 cursor-pointer items-center">
              <input
                id="featured-product"
                type="checkbox"
                checked={isFeatured}
                onChange={event => setIsFeatured(event.target.checked)}
                className="peer sr-only"
              />
              <span className="h-6 w-11 rounded-full bg-[var(--shop-surface)] transition peer-checked:bg-[#E1BD65] peer-focus-visible:ring-2 peer-focus-visible:ring-[#E1BD65]/40 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-[var(--shop-border)] after:bg-white after:transition-transform after:content-[''] peer-checked:after:translate-x-full" />
            </label>
          </div>
        </div>

        {/* SUBMIT ACTIONS */}
        <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-[var(--shop-border)]">
          <button
            type="button"
            onClick={onCancel}
            className="px-6 py-3 rounded-xl border border-[var(--shop-border)] hover:bg-[var(--shop-surface)] text-[var(--shop-muted)] text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || isUploading}
            className="shop-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Check size={16} />
            {isSubmitting ? 'Saving...' : productId ? 'Update Product' : 'Save Product'}
          </button>
        </div>
      </form>

      {/* â”€â”€ RIGHT: LIVE MARKETPLACE CARD PREVIEW (5 cols) â”€â”€ */}
      <div className="min-w-0 lg:col-span-5 lg:self-start lg:sticky lg:top-4 space-y-4">
        <div className="flex items-center gap-2 text-[var(--shop-muted)]">
          <Eye size={16} className="text-[var(--shop-accent)]" />
          <h3 className="text-xs font-black uppercase text-[var(--shop-muted)] tracking-wider">Marketplace Card Live Preview</h3>
        </div>

        <div className="max-w-sm mx-auto">
          {(() => {
            const previewCar = {
              id: 'preview',
              name: name.trim() || 'Product Title / Casting Name',
              brand,
              scale: scale || '1:64',
              casingType: casingType || 'Blister',
              price: price ? Number(price) : 0,
              poAmount: isPrebook ? Number(poAmount || 0) : 0,
              isPrebook: isPrebook,
              image: images[0] || '/brand-mark.webp',
              tag: (tag && tag !== 'None') ? tag : null,
              tags: subtags,
              subtags: subtags,
              description: description,
              lane: (tag && tag !== 'None') ? tag : null,
              arrivalDate: arrivalDate.trim() || null,
              releaseDate: arrivalDate.trim() || null,
              customerEta: arrivalDate.trim() || null,
              availableStock: availableStock ?? 10
            };
            return <ShopProductCard product={previewCar} preview />;
          })()}
        </div>
      </div>
    </div>
    </AdminDataGate>
  );
}
