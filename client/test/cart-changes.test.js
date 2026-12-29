import { describe, expect, it } from 'vitest';
import {
  addItem,
  finishOrder,
  fitToStock,
  removeItem,
  setQuantity,
} from '../src/cart/cart-changes.js';

const items = [
  { productId: 1, quantity: 2 },
  { productId: 2, quantity: 1 },
];
const cart = { items, orderKey: null };
const sentCart = { items, orderKey: 'key-1' };

describe('addItem', () => {
  it('adds a new product at the end with quantity 1', () => {
    expect(addItem(cart, 3).items).toEqual([...items, { productId: 3, quantity: 1 }]);
  });

  it('adds one more of a product that is already there', () => {
    expect(addItem(cart, 1).items).toEqual([
      { productId: 1, quantity: 3 },
      { productId: 2, quantity: 1 },
    ]);
  });
});

describe('setQuantity', () => {
  it('changes the quantity of one product only', () => {
    expect(setQuantity(cart, 2, 5).items).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 5 },
    ]);
  });

  it('stays between 1 and 20, the range the server accepts', () => {
    expect(setQuantity(cart, 2, 0).items[1].quantity).toBe(1);
    expect(setQuantity(cart, 2, 5000).items[1].quantity).toBe(20);

    const full = { items: [{ productId: 1, quantity: 20 }], orderKey: null };
    expect(addItem(full, 1)).toEqual(full);
  });
});

describe('removeItem', () => {
  it('removes one product', () => {
    expect(removeItem(cart, 1).items).toEqual([{ productId: 2, quantity: 1 }]);
  });

  it('keeps the key of an unconfirmed order, also when the cart is emptied', () => {
    const smaller = removeItem(sentCart, 1);
    expect(smaller.orderKey).toBe('key-1');
    expect(removeItem(smaller, 2)).toEqual({ items: [], orderKey: 'key-1' });
  });
});

describe('fitToStock', () => {
  it('cuts quantities to the stock and drops items that are sold out', () => {
    const wanted = {
      items: [
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 5 },
        { productId: 3, quantity: 1 },
      ],
      orderKey: null,
    };
    const lines = [
      { productId: 1, stock: 9 },
      { productId: 2, stock: 3 },
      { productId: 3, stock: 0 },
    ];
    expect(fitToStock(wanted, lines).items).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);
  });
});

describe('finishOrder', () => {
  it('takes out what was bought and keeps what was added since', () => {
    const boughtItems = [
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 1 },
    ];
    expect(finishOrder(sentCart, 'key-1', boughtItems)).toEqual({
      items: [{ productId: 1, quantity: 1 }],
      orderKey: null,
    });
  });

  it('counts once, even if the answer comes twice', () => {
    const refilled = addItem(finishOrder(sentCart, 'key-1', items), 1);
    expect(finishOrder(refilled, 'key-1', items)).toBe(refilled);
  });
});
