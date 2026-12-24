export function productPath(product) {
  const key = product.slug || product.productId || product.product_id || product.id
  return '/product/' + encodeURIComponent(key)
}

export function brandPath(name) {
  return '/brands/' + encodeURIComponent(name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
}

export function productCopy(product) {
  const brand = product.brand?.trim() || ''
  const name = brand && !product.name.toLowerCase().startsWith(brand.toLowerCase())
    ? brand + ' ' + product.name : product.name
  const variant = [product.casing, product.sku].filter(Boolean).join(' · ')
  const title = [name, variant, 'Garage Kings India'].filter(Boolean).join(' | ')
  const description = [name, product.scale, variant, product.description?.trim() || 'Explore this diecast model at Garage Kings India.']
    .filter(Boolean).join(' · ').replace(/\s+/g, ' ').slice(0, 240)
  return { name, title, description }
}

export function brandCopy(brand) {
  return {
    title: brand.name + ' Diecast Models | Garage Kings India',
    description: 'Explore ' + brand.name + ' diecast models at Garage Kings India. Compare prices, scales, in-stock models and pre-orders.',
  }
}

