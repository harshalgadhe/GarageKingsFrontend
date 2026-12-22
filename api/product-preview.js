const SITE_ORIGIN = 'https://www.garagekingsindia.com';
const API_ORIGIN = process.env.GARAGEKINGS_API_ORIGIN || 'https://d2ibhhn5bex55q.cloudfront.net';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function absoluteUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value, SITE_ORIGIN);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    if (['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
      return new URL(`${parsed.pathname}${parsed.search}`, SITE_ORIGIN).toString();
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function firstImage(product) {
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

function pageHtml(shell, product, id) {
  const canonicalUrl = `${SITE_ORIGIN}/product/${encodeURIComponent(id)}`;
  const productName = product?.name || 'Collectible model';
  const brandName = product?.brand?.trim() || '';
  const displayName = brandName && !productName.toLowerCase().startsWith(brandName.toLowerCase())
    ? `${brandName} ${productName}`
    : productName;
  const title = `${displayName} | Garage Kings`;
  const modelId = product?.sku ? ` Model ID: ${product.sku}.` : '';
  const description = (product?.description?.trim()
    || `Shop ${displayName}${product?.scale ? ` in ${product.scale} scale` : ''} at Garage Kings India.${modelId}`
  ).replace(/\s+/g, ' ');
  const image = firstImage(product);
  const socialImage = image || `${SITE_ORIGIN}/brand-logo.png`;
  const price = Number(product?.price ?? product?.sellingPrice);
  const preorder = product?.isPrebook || product?.status === 'Pre-Order';
  const inStock = !product?.isSoldOut && Number(product?.availableStock ?? product?.stock) > 0;
  const availability = inStock ? (preorder ? 'PreOrder' : 'InStock') : 'OutOfStock';
  const hasPrice = Number.isFinite(price) && price > 0;
  const productData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: displayName,
    description,
    url: canonicalUrl,
    ...(image && { image }),
    ...(brandName && { brand: { '@type': 'Brand', name: brandName } }),
    ...(product?.sku && { sku: product.sku }),
    ...(hasPrice && {
      offers: {
        '@type': 'Offer', url: canonicalUrl, priceCurrency: 'INR', price,
        availability: `https://schema.org/${availability}`,
      },
    }),
  };
  const jsonLd = JSON.stringify(productData).replaceAll('<', '\\u003c');

  const head = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description.slice(0, 220))}">
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
    <meta property="og:type" content="product">
    <meta property="og:site_name" content="Garage Kings">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
    <meta property="og:image" content="${escapeHtml(socialImage)}">
    <meta property="og:image:alt" content="${escapeHtml(displayName)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${escapeHtml(socialImage)}">
    <script type="application/ld+json">${jsonLd}</script>`;
  const content = `<main style="max-width:720px;margin:auto;padding:24px">
      <h1>${escapeHtml(displayName)}</h1>
      <p>${escapeHtml(description)}</p>
      ${hasPrice ? `<p>${preorder ? 'Full pre-order price' : 'Price'}: ₹${price.toLocaleString('en-IN')}</p>` : ''}
      <p>${{ InStock: 'In stock', PreOrder: 'Pre-order', OutOfStock: 'Sold out' }[availability]}</p>
    </main>`;
  return shell
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>/gi, '')
    .replace('</head>', () => `${head}\n</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
}

export default {
  async fetch(request) {
    const requestUrl = new URL(request.url);
    const id = String(requestUrl.searchParams.get('id') || '').trim();
    if (!id) return new Response('Product ID is required.', { status: 400 });

    try {
      const [response, app] = await Promise.all([
        fetch(`${API_ORIGIN}/api/v1/products/${encodeURIComponent(id)}`, {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(5000),
        }),
        fetch(new URL('/storefront-html/shell.html', requestUrl), { signal: AbortSignal.timeout(5000) }),
      ]);
      if (!app.ok) throw new Error('Storefront shell unavailable');
      const shell = await app.text();
      if (!shell.includes('<div id="root"></div>')) throw new Error('Invalid storefront shell');
      if ([404, 410].includes(response.status)) {
        return new Response(shell, {
          status: 404,
          headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' },
        });
      }
      if (!response.ok) throw new Error('Product catalog unavailable');
      const product = await response.json();
      if (!product?.name) throw new Error('Invalid product response');
      return new Response(pageHtml(shell, product, id), {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      });
    } catch {
      return new Response('Product page temporarily unavailable. Please try again.', {
        status: 503,
        headers: { 'cache-control': 'no-store', 'retry-after': '60' },
      });
    }
  },
};
