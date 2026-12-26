export const MAX_QUANTITY = 999;

/**
 * The cart is { items, orderKey }.
 *
 * items is a list of { productId, quantity }, in the order products were added. It holds no
 * prices. Those always come from the server.
 *
 * orderKey belongs to an order that was sent, but neither confirmed nor refused yet. That order may
 * exist, so every new try has to carry the same key. At any other time it is null.
 *
 * The functions below never change a cart. They return a new one.
 */
export const EMPTY_CART = { items: [], orderKey: null };

/** An emptied cart has nothing to try again, so the key goes with the last item. */
const withItems = (cart, items) => (items.length > 0 ? { ...cart, items } : EMPTY_CART);

export function addItem(cart, productId) {
  const item = cart.items.find((candidate) => candidate.productId === productId);
  if (item) return setQuantity(cart, productId, item.quantity + 1);
  return withItems(cart, [...cart.items, { productId, quantity: 1 }]);
}

/** The server accepts only 1 to 999, so the cart never holds anything else. */
export function setQuantity(cart, productId, wanted) {
  const quantity = Math.min(Math.max(wanted, 1), MAX_QUANTITY);
  return withItems(
    cart,
    cart.items.map((item) => (item.productId === productId ? { ...item, quantity } : item)),
  );
}

export function removeItem(cart, productId) {
  return withItems(
    cart,
    cart.items.filter((item) => item.productId !== productId),
  );
}

/**
 * The closest cart that can be ordered: quantities cut to the stock, sold out items removed.
 * It starts from the cart, because the lines of a quote can be older than the last change.
 */
export function fitToStock(cart, lines) {
  const stock = new Map(lines.map((line) => [line.productId, line.stock]));
  return withItems(
    cart,
    cart.items
      .map((item) => ({
        ...item,
        quantity: Math.min(item.quantity, stock.get(item.productId) ?? item.quantity),
      }))
      .filter((item) => item.quantity > 0),
  );
}

/** Ends the order with this key and takes out what was bought. Whatever was added since stays. */
export function finishOrder(cart, orderKey, boughtItems) {
  // The same order can be answered twice, for example to two tabs. Only the first time counts.
  if (orderKey !== cart.orderKey) return cart;

  const bought = new Map(boughtItems.map(({ productId, quantity }) => [productId, quantity]));
  const items = cart.items
    .map((item) => ({ ...item, quantity: item.quantity - (bought.get(item.productId) ?? 0) }))
    .filter((item) => item.quantity > 0);
  return { items, orderKey: null };
}
