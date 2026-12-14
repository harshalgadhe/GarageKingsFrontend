export const featuredBrands = ['Mini GT', 'Hot Wheels', 'Pop Race', 'Kaido House', 'Tarmac Works', 'Inno64']
export const brandSlug = name => name.toLowerCase().replaceAll(' ', '-')
export const brandLogo = name => `/collector-brands/${brandSlug(name)}.webp`
export const brandCatalogLink = name => `/marketplace?${new URLSearchParams({ brand: name })}`
import { getBrands } from './db'


let directoryRequest
export function getBrandDirectory() {
  if (!directoryRequest) directoryRequest = getBrands(false, { directory: true }).catch(error => {
    directoryRequest = undefined
    throw error
  })
  return directoryRequest
}
