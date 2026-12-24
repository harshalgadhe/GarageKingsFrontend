export { productPath, productCopy } from './merchant-urls.js'
import { productPath } from './merchant-urls.js'

export const origin = 'https://www.garagekingsindia.com'
const api = process.env.GARAGEKINGS_API_ORIGIN || 'https://d2ibhhn5bex55q.cloudfront.net'

export async function catalog(path) {
  const result = await fetch(api + '/api/v1/' + path, { signal: AbortSignal.timeout(5000) })
  if (!result.ok) throw new Error('Catalog unavailable: ' + result.status)
  return result.json()
}

export async function products(brand, includeSoldOut = false) {
  const query = new URLSearchParams({ sort: 'newest' })
  if (brand) query.set('brand', brand)
  if (includeSoldOut) query.set('includeSoldOut', 'true')
  const load = page => catalog('products?' + query + '&page=' + page)
  const first = await load(1)
  if (!Number.isSafeInteger(first.totalPages) || first.totalPages < 0 || first.totalPages > 500) throw new Error('Invalid pagination')
  const items = [...first.products]
  for (let page = 2; page <= first.totalPages; page += 4) {
    const count = Math.min(4, first.totalPages - page + 1)
    const batch = await Promise.all(Array.from({length: count}, (_, i) => load(page + i)))
    for (const result of batch) items.push(...result.products)
  }
  if (items.length !== first.total || new Set(items.map(productPath)).size !== items.length ||
      items.some(item => !item.name || !item.id)) throw new Error('Incomplete catalog or URL migration')
  return items
}

export function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;')
}

export function jsonScript(data) {
  return '<script type="application/ld+json">' + JSON.stringify(data).replaceAll('<', '\\u003c') + '</script>'
}

export function breadcrumbs(links) {
  return jsonScript({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [['Shop', '/'], ...links].map(([name, path], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: origin + path,
    })),
  })
}

export async function loadShell(request) {
  const response = await fetch(new URL('/storefront-html/shell.html', request.url), { signal: AbortSignal.timeout(5000) })
  const shell = await response.text()
  if (!response.ok || !shell.includes('<div id="root"></div>')) throw new Error('Invalid storefront shell')
  return shell
}

export function htmlResponse(html, status = 200, indexable = true) {
  return new Response(html, { status, headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': status === 200 ? 'public, s-maxage=60, stale-while-revalidate=300' : 'no-store',
    ...(!indexable && { 'x-robots-tag': 'noindex' }),
  } })
}

export function unavailable() {
  return new Response('Catalog temporarily unavailable.', {
    status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '60' },
  })
}


function absoluteUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value, origin);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    if (['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
      return new URL(`${parsed.pathname}${parsed.search}`, origin).toString();
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function firstImage(product) {
  const candidates = [product?.image, ...(Array.isArray(product?.images) ? product.images : [])];
  for (const candidate of candidates) {
    const value = typeof candidate === 'string'
      ? candidate
      : candidate?.fullUrl || candidate?.full_url || candidate?.mediumUrl || candidate?.medium_url
        || candidate?.thumbnailUrl || candidate?.thumbnail_url || candidate?.url || candidate?.src;
    const url = absoluteUrl(value);
    if (url) return url;
  }
  return null;
}

