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

/** The closest cart that can be ordered: quantities cut to the stock, sold out items removed. */
export function fitToStock(lines) {
  return lines
    .filter((line) => line.stock > 0)
    .map(({ productId, quantity, stock }) => ({ productId, quantity: Math.min(quantity, stock) }));
}
