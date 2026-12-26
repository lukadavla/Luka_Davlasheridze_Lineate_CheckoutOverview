/** Short text for a quote line that cannot be ordered as it is, or null when all is well. */
export function describeProblem({ problem, stock }) {
  switch (problem) {
    case 'NOT_ENOUGH_STOCK':
      return `Only ${stock} left`;
    case 'OUT_OF_STOCK':
      return 'Sold out';
    case 'NOT_FOUND':
      return 'No longer sold';
    default:
      return null;
  }
}

/**
 * The closest cart that can be ordered: quantities cut to the stock, sold out items removed.
 * It starts from the cart, because the lines of a quote can be older than the last change.
 */
export function fitToStock(items, lines) {
  const stock = new Map(lines.map((line) => [line.productId, line.stock]));
  return items
    .map((item) => ({
      ...item,
      quantity: Math.min(item.quantity, stock.get(item.productId) ?? item.quantity),
    }))
    .filter((item) => item.quantity > 0);
}
