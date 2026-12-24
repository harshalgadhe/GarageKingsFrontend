import { existingMerchantIds } from '../scripts/merchant-product-ids.js'
import { origin, products, firstImage, escapeHtml } from '../scripts/merchant-catalog.js'
import { productPath, productCopy } from '../scripts/merchant-catalog.js'

function availabilityDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return null
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed) || parsed <= Date.now() || parsed > Date.now() + 366 * 86400000) return null
  return value.length === 10 ? value + 'T00:00:00+05:30' : value
}

export function merchantXml(models, overrides = {}) {
  const ids = new Set()
  const items = []
  for (const model of models) {
    const image = firstImage(model)
    const price = Number(model.price)
    if (!model.id || !image || !Number.isFinite(price) || price <= 0) continue
    const preorder = model.isPrebook || model.status === 'Pre-Order'
    const date = availabilityDate(model.customerEta)
    // Quarter-only ETAs cannot satisfy Google's mandatory preorder date.
    if (preorder) continue
    const id = String(overrides[model.id] ?? existingMerchantIds[model.id] ?? model.id)
    if (!id || id.length > 50 || ids.has(id)) throw new Error('Invalid or duplicate Merchant ID')
    ids.add(id)
    const copy = productCopy(model)
    const available = !model.isSoldOut && Number(model.availableStock ?? model.stock) > 0
    const values = {
      id, title: copy.name.slice(0, 150), description: model.description || copy.description,
      link: origin + productPath(model), image_link: image, brand: model.brand,
      price: price.toFixed(2) + ' INR',
      availability: available ? preorder ? 'preorder' : 'in_stock' : 'out_of_stock',
      ...(preorder && { availability_date: date }),
      ...(model.condition && { condition: model.condition }),
    }
    const fields = Object.entries(values).filter(([, value]) => value != null && value !== '')
      .map(([key, value]) => '<g:' + key + '>' + escapeHtml(value) + '</g:' + key + '>').join('')
    items.push('<item>' + fields + '<g:shipping><g:country>IN</g:country><g:price>200.00 INR</g:price></g:shipping></item>')
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>' +
    '<title>Garage Kings India</title><link>' + origin + '</link><description>Diecast models</description>' +
    items.join('\n') + '</channel></rss>'
}

export default async function handler(_request, response) {
  try {
    const overrides = JSON.parse(process.env.MERCHANT_PRODUCT_IDS_JSON || '{}')
    if (!overrides || Array.isArray(overrides) || typeof overrides !== 'object') throw new Error('Invalid ID mapping')
    const xml = merchantXml(await products(), overrides)
    response.setHeader('Content-Type', 'application/xml; charset=utf-8')
    response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300')
    return response.status(200).send(xml)
  } catch (error) {
    console.error('Merchant feed unavailable:', error.message)
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Retry-After', '300')
    return response.status(503).send('Product feed temporarily unavailable.')
  }
}

