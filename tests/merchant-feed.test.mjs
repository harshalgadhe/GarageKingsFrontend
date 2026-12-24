import test from 'node:test'
import assert from 'node:assert/strict'
import { merchantXml } from '../api/merchant-feed.js'

test('feed uses full prices, stable IDs and exact preorder dates', () => {
  const item = { id: 'uuid', slug: 'brand-car', name: 'Car & box', brand: 'Brand', price: 2000,
    deposit: 299, stock: 1, image: 'https://images.example/car.webp?a=1&b=2' }
  const upcoming = new Date(Date.now() + 10 * 86400000).toISOString()
  const models = [item, { ...item, id: 'po', slug: 'po', isPrebook: true, customerEta: upcoming },
    { ...item, id: 'unknown-eta', isPrebook: true, customerEta: 'Q4 2027' },
    { ...item, id: 'gone', stock: 0 },
    { ...item, id: 'no-image', image: null },
    { ...item, id: 'no-price', price: 0 }]
  const xml = merchantXml(models, { uuid: 'existing-merchant-id' })
  assert.equal((xml.match(/<item>/g) || []).length, 2)
  assert.ok(xml.includes('<g:id>existing-merchant-id</g:id>'))
  assert.ok(xml.includes('https://www.garagekingsindia.com/product/brand-car'))
  assert.ok(xml.includes('<g:price>2000.00 INR</g:price>'))
  assert.ok(!xml.includes('299') && !xml.includes('unknown-eta'))
  assert.ok(!xml.includes('<g:availability_date>'))
  assert.ok(xml.includes('<g:availability>out_of_stock</g:availability>'))
  assert.ok(xml.includes('a=1&amp;b=2'))
  assert.throws(() => merchantXml([item, item]), /duplicate/)
})



test('existing manually added Merchant IDs survive the feed transition', async () => {
  const { existingMerchantIds } = await import('../scripts/merchant-product-ids.js')
  const date = new Date(Date.now() + 10 * 86400000).toISOString()
  const models = Object.keys(existingMerchantIds).map(id => ({ id, slug: 'model-' + id,
    name: 'Synthetic model', price: 2000, stock: 1, isPrebook: false, customerEta: date,
    image: 'https://images.example/product.webp' }))
  const xml = merchantXml(models)
  for (const id of Object.values(existingMerchantIds)) assert.ok(xml.includes('<g:id>' + id + '</g:id>'))
  assert.equal((xml.match(/<item>/g) || []).length, 5)
})
