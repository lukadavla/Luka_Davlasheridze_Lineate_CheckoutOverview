import { fitToStock } from './stock-problems.js';

export const MAX_QUANTITY = 999;

export const EMPTY_CART = { items: [], orderKey: null };

/** The server refuses any other quantity, so the cart never holds one. */
const toValidQuantity = (quantity) => Math.min(Math.max(quantity, 1), MAX_QUANTITY);

/**
 * The cart is { items, orderKey }.
 *
 * items is a list of { productId, quantity }, in the order products were added. It holds no
 * prices. Those always come from the server.
 *
 * orderKey belongs to an order that was sent, but neither confirmed nor refused yet. That order may
 * exist, so every new try has to carry the same key. At any other time it is null.
 */
export function cartReducer(cart, action) {
  switch (action.type) {
    case 'orderStarted':
      return { ...cart, orderKey: action.orderKey };
    case 'orderAnswered':
      // The same order can be answered twice, for example to two tabs. Only the first time counts.
      if (action.orderKey !== cart.orderKey) return cart;
      return { items: takeOut(cart.items, action.orderedItems), orderKey: null };
    default: {
      const items = changeItems(cart.items, action);
      return items.length > 0 ? { ...cart, items } : EMPTY_CART;
    }
  }
}

function changeItems(items, action) {
  switch (action.type) {
    case 'added': {
      const isNew = !items.some((item) => item.productId === action.productId);
      if (isNew) return [...items, { productId: action.productId, quantity: 1 }];
      return items.map((item) =>
        item.productId === action.productId
          ? { ...item, quantity: toValidQuantity(item.quantity + 1) }
          : item,
      );
    }
    case 'quantityChanged':
      return items.map((item) =>
        item.productId === action.productId
          ? { ...item, quantity: toValidQuantity(action.quantity) }
          : item,
      );
    case 'removed':
      return items.filter((item) => item.productId !== action.productId);
    case 'fittedToStock':
      return fitToStock(items, action.lines);
    default:
      throw new Error(`Unknown cart action: ${action.type}`);
  }
}

/** What is left after an order. The cart can hold more than was ordered if it changed since then. */
function takeOut(items, orderedItems) {
  const ordered = new Map(orderedItems.map(({ productId, quantity }) => [productId, quantity]));
  return items
    .map((item) => ({ ...item, quantity: item.quantity - (ordered.get(item.productId) ?? 0) }))
    .filter((item) => item.quantity > 0);
}
