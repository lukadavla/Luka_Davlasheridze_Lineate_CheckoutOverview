import { describe, expect, it } from 'vitest';
import { cartReducer } from '../src/cart/cart-reducer.js';
import { fitToStock } from '../src/cart/stock-problems.js';

const items = [
  { productId: 1, quantity: 2 },
  { productId: 2, quantity: 1 },
];
const cart = { items, orderKey: null };
const sentCart = { items, orderKey: 'key-1' };

describe('cartReducer', () => {
  it('adds a new product at the end with quantity 1', () => {
    expect(cartReducer(cart, { type: 'added', productId: 3 }).items).toEqual([
      ...items,
      { productId: 3, quantity: 1 },
    ]);
  });

  it('adds one more of a product that is already there', () => {
    expect(cartReducer(cart, { type: 'added', productId: 1 }).items).toEqual([
      { productId: 1, quantity: 3 },
      { productId: 2, quantity: 1 },
    ]);
  });

  it('changes the quantity of one product only', () => {
    const change = { type: 'quantityChanged', productId: 2, quantity: 5 };
    expect(cartReducer(cart, change).items).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 5 },
    ]);
  });

  it('keeps quantities between 1 and 999, the range the server accepts', () => {
    const setTo = (quantity) =>
      cartReducer(cart, { type: 'quantityChanged', productId: 2, quantity }).items[1].quantity;
    expect(setTo(0)).toBe(1);
    expect(setTo(5000)).toBe(999);

    const full = { items: [{ productId: 1, quantity: 999 }], orderKey: null };
    expect(cartReducer(full, { type: 'added', productId: 1 })).toEqual(full);
  });

  it('removes a product', () => {
    expect(cartReducer(cart, { type: 'removed', productId: 1 }).items).toEqual([
      { productId: 2, quantity: 1 },
    ]);
  });

  it('takes out what was ordered and keeps what was added since', () => {
    const orderedItems = [
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 1 },
    ];
    expect(
      cartReducer(sentCart, { type: 'orderAnswered', orderKey: 'key-1', orderedItems }),
    ).toEqual({ items: [{ productId: 1, quantity: 1 }], orderKey: null });
  });

  it('takes an ordered item out once, even if the answer comes twice', () => {
    const answer = { type: 'orderAnswered', orderKey: 'key-1', orderedItems: items };
    const refilled = cartReducer(cartReducer(sentCart, answer), { type: 'added', productId: 1 });
    expect(cartReducer(refilled, answer)).toBe(refilled);
  });

  it('keeps the key of an unconfirmed order until the cart is emptied', () => {
    const smaller = cartReducer(sentCart, { type: 'removed', productId: 1 });
    expect(smaller.orderKey).toBe('key-1');
    expect(cartReducer(smaller, { type: 'removed', productId: 2 }).orderKey).toBeNull();
  });

  it('fails loudly on a mistyped action', () => {
    expect(() => cartReducer(cart, { type: 'ad' })).toThrow('Unknown cart action: ad');
  });
});

describe('fitToStock', () => {
  it('cuts quantities to the stock and drops items that are sold out', () => {
    const wanted = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 5 },
      { productId: 3, quantity: 1 },
    ];
    const lines = [
      { productId: 1, stock: 9 },
      { productId: 2, stock: 3 },
      { productId: 3, stock: 0 },
    ];
    expect(fitToStock(wanted, lines)).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);
  });
});
