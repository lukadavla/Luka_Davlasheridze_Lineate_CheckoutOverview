export const CART_KEY = 'cart';

const isCartItem = (item) =>
  Number.isInteger(item?.productId) &&
  Number.isInteger(item.quantity) &&
  item.quantity >= 1 &&
  item.quantity <= 999;

/** Reads the saved cart. Anything damaged or edited by hand is left out. */
export function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(saved) ? saved.filter(isCartItem) : [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // Storage is full or blocked. The cart still works, it just ends with the tab.
  }
}
