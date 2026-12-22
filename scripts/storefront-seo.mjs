import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const origin = 'https://www.garagekingsindia.com'
const pages = {
  home: {
    path: '/',
    title: 'Diecast Model Cars in India | Garage Kings',
    heading: 'Diecast model cars',
    description: 'Shop diecast model cars in India. Browse in-stock models, pre-orders and Collector Picks from Garage Kings.',
  },
  brands: {
    path: '/brands',
    title: 'Diecast Model Car Brands | Garage Kings',
    heading: 'Diecast model car brands',
    description: 'Explore diecast brands at Garage Kings, including Mini GT, Hot Wheels and Kaido House.',
  },
  collections: {
    path: '/collections',
    title: 'Collector Picks | Garage Kings',
    heading: 'Collector Picks',
    description: 'Browse the Garage Kings selection of diecast models and read why each model made the cut.',
  },
  help: {
    path: '/help',
    title: 'Ordering, Payment & Shipping Help | Garage Kings',
    heading: 'Help and frequently asked questions',
    description: 'Learn how to order, pay by UPI, and combine shipments with My Garage.',
    details: '<h2>Can I combine shipping?</h2><p>Choose Hold in My Garage to pay for the models first. After approval, select ready models in My Garage and pay one ₹200 delivery charge. Eligible Ship now orders include the ₹200 charge at checkout.</p>',
  },
  policies: {
    path: '/policies',
    title: 'Terms & Privacy | Garage Kings',
    heading: 'Terms and privacy',
    description: 'Read the Garage Kings store terms and privacy policy.',
  },
}

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function render(shell, page) {
  const canonical = new URL(page.path, origin).href
  const title = escapeHtml(page.title)
  const description = escapeHtml(page.description)
  const entity = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${origin}/#organization`, name: 'Garage Kings', url: origin, logo: `${origin}/brand-logo.png` },
      { '@type': 'WebSite', url: origin, name: 'Garage Kings', publisher: { '@id': `${origin}/#organization` } },
    ],
  }
  const links = Object.values(pages).filter(item => item.path !== page.path)
    .map(item => `<li><a href="${item.path}">${escapeHtml(item.heading)}</a></li>`).join('')
  return shell
    .replace(/<title>[^<]*<\/title>/, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:(?:title|description|url)|twitter:(?:title|description))"[^>]*>/gi, '')
    .replace('</head>', () => `
    <title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${canonical}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    ${page.path === '/' ? `<script type="application/ld+json">${JSON.stringify(entity)}</script>` : ''}
  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><main><h1>${escapeHtml(page.heading)}</h1><p>${description}</p>${page.details || ''}<nav aria-label="Storefront"><ul>${links}</ul></nav></main></div>`)
}

export function storefrontSeo() {
  let outputDirectory
  return {
    name: 'storefront-seo',
    apply: 'build',
    configResolved(config) {
      outputDirectory = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const shell = await readFile(resolve(outputDirectory, 'index.html'), 'utf8')
      if (!shell.includes('<div id="root"></div>')) throw new Error('Storefront shell is missing its root')
      const directory = resolve(outputDirectory, 'storefront-html')
      await mkdir(directory, { recursive: true })
      await Promise.all([
        writeFile(resolve(directory, 'shell.html'), shell),
        writeFile(resolve(outputDirectory, 'index.html'), render(shell, pages.home)),
        ...Object.entries(pages).filter(([key]) => key !== 'home').map(([key, page]) =>
          writeFile(resolve(directory, `${key}.html`), render(shell, page))),
      ])
    },
  }
}
