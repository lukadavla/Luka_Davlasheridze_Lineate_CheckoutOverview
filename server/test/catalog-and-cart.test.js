import { describe, expect, it } from 'vitest';
import { addProduct, getStock, newGuest } from './helpers.js';

describe('GET /api/products', () => {
  it('lists every product with its price and stock', async () => {
    const id = await addProduct({ name: 'Task Lamp', price_cents: 8900, stock: 3 });
    await addProduct({ name: 'Desk Clock', stock: 0 });

    const response = await newGuest().get('/api/products').expect(200);

    expect(response.body).toHaveLength(2);
    expect(response.body[0]).toEqual({
      id,
      name: 'Task Lamp',
      description: 'A5, 160 pages',
      category: 'Paper',
      imageUrl: '/products/notebook.svg',
      priceCents: 8900,
      stock: 3,
    });
    expect(response.body[1]).toMatchObject({ name: 'Desk Clock', stock: 0 });
  });
});

describe('POST /api/cart/quote', () => {
  it('uses prices from the database and ignores prices sent by the client', async () => {
    const productId = await addProduct({ price_cents: 1800 });

    const { body } = await newGuest()
      .post('/api/cart/quote')
      .send({ items: [{ productId, quantity: 2, unitPriceCents: 1, lineTotalCents: 2 }] })
      .expect(200);

    expect(body).toMatchObject({
      subtotalCents: 3600,
      shippingCents: 599,
      taxCents: 288,
      totalCents: 4487,
      canOrder: true,
    });
  });

  it('reports items that are short without reserving anything', async () => {
    const productId = await addProduct({ stock: 2 });

    const { body } = await newGuest()
      .post('/api/cart/quote')
      .send({ items: [{ productId, quantity: 3 }] })
      .expect(200);

    expect(body.canOrder).toBe(false);
    expect(body.lines[0]).toMatchObject({ problem: 'NOT_ENOUGH_STOCK', stock: 2 });
    expect(await getStock(productId)).toBe(2);
  });

  it.each([
    ['an empty cart', []],
    ['a zero quantity', [{ productId: 1, quantity: 0 }]],
    ['a negative quantity', [{ productId: 1, quantity: -1 }]],
    ['a fractional quantity', [{ productId: 1, quantity: 1.5 }]],
    ['a quantity sent as text', [{ productId: 1, quantity: '1' }]],
    ['a product id too large for the database', [{ productId: 2 ** 31, quantity: 1 }]],
    [
      'the same product twice',
      [
        { productId: 1, quantity: 1 },
        { productId: 1, quantity: 1 },
      ],
    ],
    ['no items at all', undefined],
  ])('rejects %s', async (_, items) => {
    const { body } = await newGuest().post('/api/cart/quote').send({ items }).expect(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('errors', () => {
  it('answers invalid JSON and unknown routes in the same shape as other errors', async () => {
    const badJson = await newGuest()
      .post('/api/cart/quote')
      .set('Content-Type', 'application/json')
      .send('{oops')
      .expect(400);
    expect(badJson.body.error.code).toBe('BAD_REQUEST');

    const unknown = await newGuest().get('/api/nothing-here').expect(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');
  });
});
