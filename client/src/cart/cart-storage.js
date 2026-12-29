import { EMPTY_CART, MAX_QUANTITY } from './cart-changes.js';

export const CART_KEY = 'cart';

const isCartItem = (item) =>
  Number.isInteger(item?.productId) && Number.isInteger(item.quantity) && item.quantity >= 1;

/** A cart saved before the limit was lowered is cut down to it, not thrown away. */
const withinLimit = (item) => ({ ...item, quantity: Math.min(item.quantity, MAX_QUANTITY) });

/** Stands in for the saved cart while the browser cannot save it. */
let unsavedCart = null;

/** Reads the saved cart. Damaged items are left out. */
export function loadCart() {
  try {
    const { items, orderKey } = JSON.parse(unsavedCart ?? localStorage.getItem(CART_KEY));
    return { items: items.filter(isCartItem).map(withinLimit), orderKey };
  } catch {
    return EMPTY_CART;
  }
}

export function saveCart(cart) {
  const text = JSON.stringify(cart);
  try {
    localStorage.setItem(CART_KEY, text);
    unsavedCart = null;
  } catch {
    // Storage is full or blocked. The cart still works, it just ends with the tab.
    unsavedCart = text;
  }
}
