export const MAX_QUANTITY = 999;

/** The server refuses any other quantity, so the cart never holds one. */
const toValidQuantity = (quantity) => Math.min(Math.max(quantity, 1), MAX_QUANTITY);

/**
 * The cart is a list of { productId, quantity }, in the order products were added.
 * It holds no prices. Those always come from the server.
 */
export function cartReducer(items, action) {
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
    case 'replaced':
      return action.items;
    default:
      throw new Error(`Unknown cart action: ${action.type}`);
  }
}
