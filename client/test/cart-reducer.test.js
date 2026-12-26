import { describe, expect, it } from 'vitest';
import { cartReducer } from '../src/cart/cart-reducer.js';
import { fitToStock } from '../src/cart/stock-problems.js';

const cart = [
  { productId: 1, quantity: 2 },
  { productId: 2, quantity: 1 },
];

describe('cartReducer', () => {
  it('adds a new product at the end with quantity 1', () => {
    expect(cartReducer(cart, { type: 'added', productId: 3 })).toEqual([
      ...cart,
      { productId: 3, quantity: 1 },
    ]);
  });

  it('adds one more of a product that is already there', () => {
    expect(cartReducer(cart, { type: 'added', productId: 1 })).toEqual([
      { productId: 1, quantity: 3 },
      { productId: 2, quantity: 1 },
    ]);
  });

  it('changes the quantity of one product only', () => {
    expect(cartReducer(cart, { type: 'quantityChanged', productId: 2, quantity: 5 })).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 5 },
    ]);
  });

  it('keeps quantities between 1 and 999, the range the server accepts', () => {
    const setTo = (quantity) =>
      cartReducer(cart, { type: 'quantityChanged', productId: 2, quantity })[1].quantity;
    expect(setTo(0)).toBe(1);
    expect(setTo(5000)).toBe(999);

    const full = [{ productId: 1, quantity: 999 }];
    expect(cartReducer(full, { type: 'added', productId: 1 })).toEqual(full);
  });

  it('removes a product', () => {
    expect(cartReducer(cart, { type: 'removed', productId: 1 })).toEqual([
      { productId: 2, quantity: 1 },
    ]);
  });

  it('fails loudly on a mistyped action', () => {
    expect(() => cartReducer(cart, { type: 'ad' })).toThrow('Unknown cart action: ad');
  });
});

describe('fitToStock', () => {
  it('cuts quantities to the stock and drops items that are sold out', () => {
    expect(
      fitToStock([
        { productId: 1, quantity: 2, stock: 9 },
        { productId: 2, quantity: 5, stock: 3 },
        { productId: 3, quantity: 1, stock: 0 },
      ]),
    ).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);
  });
});
