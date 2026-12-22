export const tourActiveKey = 'gk-shopping-tour-active'
export const tourProductKey = 'gk-shopping-tour-product'
export const tourItemKey = 'gk-shopping-tour-added-item'

export function isShoppingTourActive() {
  return sessionStorage.getItem(tourActiveKey) === '1'
}

export function trackTourCartAddition(id, quantity) {
  if (isShoppingTourActive() && !sessionStorage.getItem(tourItemKey)) {
    sessionStorage.setItem(tourItemKey, JSON.stringify({ id, quantity }))
  }
}
