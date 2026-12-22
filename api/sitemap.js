const siteOrigin = 'https://www.garagekingsindia.com';
const apiOrigin = process.env.GARAGEKINGS_API_ORIGIN || 'https://d2ibhhn5bex55q.cloudfront.net';
const publicPages = ['/', '/brands', '/collections', '/help', '/policies'];

async function catalog(path) {
  const response = await fetch(new URL(`/api/v1/${path}`, apiOrigin), { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Public catalog returned ${response.status}`);
  return response.json();
}

function productPage(page) {
  return catalog(`products?page=${page}&sort=newest`);
}

function xmlText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export default async function handler(_request, response) {
  try {
    const [brands, firstPage] = await Promise.all([catalog('brands'), productPage(1)]);
    if (!Array.isArray(brands) || !Array.isArray(firstPage.products) || !Number.isSafeInteger(firstPage.totalPages) ||
        firstPage.totalPages < 0 || firstPage.totalPages > 500) {
      throw new Error('Unexpected sitemap catalog response');
    }

    const paths = new Set(publicPages);
    for (const brand of brands) {
      if (brand.slug && brand.productCount > 0) paths.add(`/brands/${encodeURIComponent(brand.slug)}`);
    }
    function addProducts(result) {
      if (!Array.isArray(result.products)) throw new Error('Unexpected sitemap product page');
      for (const product of result.products) {
        if (product.id) paths.add(`/product/${encodeURIComponent(product.id)}`);
      }
    }
    addProducts(firstPage);
    for (let page = 2; page <= firstPage.totalPages; page += 4) {
      const size = Math.min(4, firstPage.totalPages - page + 1);
      const batch = await Promise.all(Array.from({ length: size }, (_, index) => productPage(page + index)));
      batch.forEach(addProducts);
    }
    const urls = [...paths].map(path => `  <url><loc>${xmlText(new URL(path, siteOrigin).href)}</loc></url>`);
    response.setHeader('Content-Type', 'application/xml; charset=utf-8');
    response.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return response.status(200).send([
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
    ].join('\n'));
  } catch (error) {
    console.error('Sitemap generation failed:', error.message);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Retry-After', '300');
    return response.status(503).send('Sitemap temporarily unavailable.');
  }
}
