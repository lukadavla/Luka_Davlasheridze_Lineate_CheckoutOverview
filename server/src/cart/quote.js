import { calculateTotals } from './totals.js';

/**
 * Prices a cart from the products in the database and flags every line that cannot be ordered.
 * The cart page and the order service both use it, so they always agree.
 */
export function buildQuote(items, products) {
  const productsById = new Map(products.map((product) => [product.id, product]));

  const lines = items.map(({ productId, quantity }) => {
    const product = productsById.get(productId);
    const unitPriceCents = product?.priceCents ?? 0;
    return {
      productId,
      name: product?.name ?? 'Unknown product',
      imageUrl: product?.imageUrl ?? null,
      unitPriceCents,
      quantity,
      lineTotalCents: unitPriceCents * quantity,
      stock: product?.stock ?? 0,
      problem: findProblem(product, quantity),
    };
  });

  return {
    lines,
    ...calculateTotals(lines),
    canOrder: lines.length > 0 && lines.every((line) => line.problem === null),
  };
}

function findProblem(product, quantity) {
  if (!product) return 'NOT_FOUND';
  if (product.stock === 0) return 'OUT_OF_STOCK';
  if (product.stock < quantity) return 'NOT_ENOUGH_STOCK';
  return null;
}
