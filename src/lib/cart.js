// The browser cart is a draft. The backend validates price and stock at checkout.
let cartCache = [];

export function readCart() {
  try {
    const stored = localStorage.getItem('gk_user_cart') || localStorage.getItem('gk_guest_cart');
    if (stored) {
      const items = JSON.parse(stored);
      if (Array.isArray(items)) return items;
    }
  } catch {
    // Fall back to the in-memory draft if storage is unavailable.
  }
  return cartCache;
}

export function writeCart(items) {
  try {
    localStorage.setItem('gk_guest_cart', JSON.stringify(items));
    localStorage.setItem('gk_user_cart', JSON.stringify(items));
  } catch {}
  cartCache = items;
  notifyCartUpdated();
}

export const countCartModels = () => new Set(readCart().map(item => item.id)).size;

export function subscribeCart(listener) {
  window.addEventListener('gk_cart_updated', listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener('gk_cart_updated', listener);
    window.removeEventListener('storage', listener);
  };
}

export function addModelToCart(model, quantity = 1) {
  const items = readCart();
  if (items.some(item => item.id === model.id)) return 'existing';
  if (items.length >= 20) return 'full';
  writeCart([...items, { id: model.id, name: model.name, brand: model.brand,
    image: model.image, price: model.price, quantity }]);
  return 'added';
}

export function clearCart() {
  localStorage.removeItem('gk_guest_cart');
  localStorage.removeItem('gk_user_cart');
  cartCache = [];
  notifyCartUpdated();
}

export { clearCart as clearAllUserCarts };

function notifyCartUpdated() {
  window.dispatchEvent(new CustomEvent('gk_cart_updated', { detail: { open: false } }));
}
