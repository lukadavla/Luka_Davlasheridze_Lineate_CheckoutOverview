import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  addProduct,
  countOrders,
  customer,
  db,
  getStock,
  getTotal,
  newGuest,
  placeOrder,
  sendOrder,
} from './helpers.js';

describe('POST /api/orders', () => {
  it('saves the order with its items and takes them out of stock', async () => {
    const notebook = await addProduct({ name: 'Notebook', price_cents: 1800, stock: 10 });
    const pen = await addProduct({ name: 'Pen', price_cents: 4200, stock: 5 });
    const guest = newGuest();

    const { status, body, headers } = await placeOrder(guest, [
      { productId: notebook, quantity: 2 },
      { productId: pen, quantity: 1 },
    ]);

    expect(status).toBe(201);
    expect(headers.location).toBe(`/api/orders/${body.id}`);
    expect(body).toMatchObject({
      number: 1001,
      status: 'pending',
      customer,
      items: [
        { name: 'Notebook', unitPriceCents: 1800, quantity: 2, lineTotalCents: 3600 },
        { name: 'Pen', unitPriceCents: 4200, quantity: 1, lineTotalCents: 4200 },
      ],
      subtotalCents: 7800,
      shippingCents: 0,
      taxCents: 624,
      totalCents: 8424,
    });

    expect(await db('order_items').where({ order_id: body.id })).toHaveLength(2);
    expect(await getStock(notebook)).toBe(8);
    expect(await getStock(pen)).toBe(4);

    const saved = await guest.get(`/api/orders/${body.id}`).expect(200);
    expect(saved.body).toEqual(body);
  });

  it('lists the items in the order they had in the cart', async () => {
    const first = await addProduct({ name: 'Notebook' });
    const second = await addProduct({ name: 'Pen' });

    const { body } = await placeOrder(newGuest(), [
      { productId: second, quantity: 1 },
      { productId: first, quantity: 1 },
    ]);

    expect(body.items.map(({ name }) => name)).toEqual(['Pen', 'Notebook']);
  });

  it('charges database prices, whatever prices the client sends', async () => {
    const productId = await addProduct({ price_cents: 5000 });
    const items = [{ productId, quantity: 1, unitPriceCents: 1 }];

    const { body } = await sendOrder(newGuest(), {
      items,
      expectedTotalCents: await getTotal(items),
      totalCents: 1,
    }).expect(201);

    expect(body.subtotalCents).toBe(5000);
  });

  it('refuses the order when the price changed after the customer saw it', async () => {
    const productId = await addProduct({ price_cents: 1000 });
    const items = [{ productId, quantity: 1 }];
    const expectedTotalCents = await getTotal(items);
    await db('products').where({ id: productId }).update({ price_cents: 2000 });

    const { body } = await sendOrder(newGuest(), { items, expectedTotalCents }).expect(409);

    expect(body.error).toMatchObject({
      code: 'TOTAL_CHANGED',
      details: { expectedTotalCents, totalCents: await getTotal(items) },
    });
    expect(await countOrders()).toBe(0);
    expect(await getStock(productId)).toBe(10);
  });

  it('changes nothing when one of several items is short', async () => {
    const enough = await addProduct({ name: 'Notebook', stock: 10 });
    const short = await addProduct({ name: 'Task Lamp', stock: 1 });

    const { status, body } = await placeOrder(newGuest(), [
      { productId: enough, quantity: 2 },
      { productId: short, quantity: 2 },
    ]);

    expect(status).toBe(409);
    expect(body.error).toMatchObject({
      code: 'ITEMS_UNAVAILABLE',
      details: [{ productId: short, name: 'Task Lamp', requested: 2, available: 1 }],
    });
    expect(await countOrders()).toBe(0);
    expect(await getStock(enough)).toBe(10);
    expect(await getStock(short)).toBe(1);
  });

  it('puts the stock back when saving the order fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // The total does not fit into its column. That fails only after the stock was reduced.
    const productId = await addProduct({ price_cents: 2_000_000_000, stock: 5 });

    const { status } = await placeOrder(newGuest(), [{ productId, quantity: 2 }]);

    expect(status).toBe(500);
    expect(await countOrders()).toBe(0);
    expect(await getStock(productId)).toBe(5);
  });

  it('refuses a product that does not exist', async () => {
    const { status, body } = await placeOrder(newGuest(), [{ productId: 999, quantity: 1 }]);
    expect(status).toBe(409);
    expect(body.error.details[0].problem).toBe('NOT_FOUND');
  });

  it('names every customer field that is missing or wrong', async () => {
    const productId = await addProduct();
    const { body } = await sendOrder(newGuest(), {
      customer: { ...customer, name: '   ', email: 'ada', city: undefined },
      items: [{ productId, quantity: 1 }],
      expectedTotalCents: 0,
    }).expect(400);

    expect(body.error.details).toEqual([
      { field: 'customer.name', message: 'Enter your full name.' },
      { field: 'customer.email', message: 'Enter an email address like name@example.com.' },
      { field: 'customer.city', message: 'Enter your city.' },
    ]);
  });

  it('refuses text that the database cannot store', async () => {
    const productId = await addProduct();
    const items = [{ productId, quantity: 1 }];
    const { body } = await sendOrder(newGuest(), {
      customer: { ...customer, address: 'Main Street\0 1' },
      items,
      expectedTotalCents: await getTotal(items),
    }).expect(400);

    expect(body.error.details.map(({ field }) => field)).toEqual(['customer.address']);
  });

  it('requires an idempotency key', async () => {
    const productId = await addProduct();
    const { body } = await newGuest()
      .post('/api/orders')
      .send({ customer, items: [{ productId, quantity: 1 }], expectedTotalCents: 0 })
      .expect(400);
    expect(body.error.details[0].field).toBe('idempotency-key');
  });

  it('returns the first order when the same request is sent again', async () => {
    const productId = await addProduct({ stock: 1 });
    const guest = newGuest();
    const items = [{ productId, quantity: 1 }];
    const order = { key: randomUUID(), items, expectedTotalCents: await getTotal(items) };

    const first = await sendOrder(guest, order).expect(201);
    // The only unit is sold by now, but it was sold to this very order.
    const second = await sendOrder(guest, order).expect(200);

    expect(second.body.id).toBe(first.body.id);
    expect(await countOrders()).toBe(1);
    expect(await getStock(productId)).toBe(0);
  });
});

describe('GET /api/orders', () => {
  it('lists the orders of this guest, newest first', async () => {
    const productId = await addProduct();
    const guest = newGuest();
    await placeOrder(guest, [{ productId, quantity: 2 }]);
    await placeOrder(guest, [{ productId, quantity: 1 }]);
    await placeOrder(newGuest(), [{ productId, quantity: 1 }]);

    const { body } = await guest.get('/api/orders').expect(200);

    expect(body.map(({ number, itemCount }) => [number, itemCount])).toEqual([
      [1002, 1],
      [1001, 2],
    ]);
  });

  it('hides an order from every other guest', async () => {
    const productId = await addProduct();
    const { body: order } = await placeOrder(newGuest(), [{ productId, quantity: 1 }]);
    const stranger = newGuest();

    await stranger.get(`/api/orders/${order.id}`).expect(404);
    await stranger
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: 'cancelled' })
      .expect(404);
    expect(await getStock(productId)).toBe(9);
  });

  it('keeps an order as it was when the product changes later', async () => {
    const productId = await addProduct({ name: 'Notebook', price_cents: 1000 });
    const guest = newGuest();
    const { body: order } = await placeOrder(guest, [{ productId, quantity: 1 }]);
    await db('products').where({ id: productId }).update({ name: 'Renamed', price_cents: 9999 });

    const { body } = await guest.get(`/api/orders/${order.id}`).expect(200);
    expect(body.items[0]).toMatchObject({ name: 'Notebook', unitPriceCents: 1000 });
    expect(body.totalCents).toBe(order.totalCents);
  });

  it('answers 404 for an id that is not a valid id', async () => {
    await newGuest().get('/api/orders/not-an-id').expect(404);
  });
});
