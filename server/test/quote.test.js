import { describe, expect, it } from 'vitest';
import { buildQuote } from '../src/cart/quote.js';

const product = (id, overrides) => ({
  id,
  name: `Product ${id}`,
  imageUrl: `/products/${id}.svg`,
  priceCents: 1000,
  stock: 5,
  ...overrides,
});

const problemOf = (quantity, stock) =>
  buildQuote([{ productId: 1, quantity }], [product(1, { stock })]).lines[0].problem;

describe('buildQuote', () => {
  it('prices each line from the product and keeps the order of the cart', () => {
    const quote = buildQuote(
      [
        { productId: 2, quantity: 3 },
        { productId: 1, quantity: 1 },
      ],
      [product(1), product(2, { priceCents: 250 })],
    );

    expect(
      quote.lines.map((line) => [line.name, line.unitPriceCents, line.lineTotalCents]),
    ).toEqual([
      ['Product 2', 250, 750],
      ['Product 1', 1000, 1000],
    ]);
    expect(quote.subtotalCents).toBe(1750);
    expect(quote.canOrder).toBe(true);
  });

  it('allows a quantity up to the stock and flags anything above it', () => {
    expect(problemOf(5, 5)).toBeNull();
    expect(problemOf(6, 5)).toBe('NOT_ENOUGH_STOCK');
    expect(problemOf(1, 0)).toBe('OUT_OF_STOCK');
  });

  it('flags a product that no longer exists and does not charge for it', () => {
    const quote = buildQuote([{ productId: 9, quantity: 2 }], []);
    expect(quote.lines[0]).toMatchObject({ problem: 'NOT_FOUND', lineTotalCents: 0 });
    expect(quote.canOrder).toBe(false);
  });

  it('blocks the whole order when one line has a problem', () => {
    const items = [
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 1 },
    ];
    expect(buildQuote(items, [product(1), product(2, { stock: 0 })]).canOrder).toBe(false);
  });
});
