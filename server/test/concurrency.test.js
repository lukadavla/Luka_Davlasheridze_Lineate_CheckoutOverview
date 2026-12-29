import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  addProduct,
  countOrders,
  db,
  getStock,
  getTotal,
  newGuest,
  placeOrder,
  sendOrder,
} from './helpers.js';

const times = (count, callback) => Promise.all(Array.from({ length: count }, callback));

const countByStatus = (responses) =>
  Object.fromEntries(
    Object.entries(Object.groupBy(responses, ({ status }) => status)).map(([status, group]) => [
      status,
      group.length,
    ]),
  );

describe('orders placed at the same moment', () => {
  it('sells 5 units to exactly 5 of 20 buyers', async () => {
    const productId = await addProduct({ stock: 5 });
    const items = [{ productId, quantity: 1 }];
    const expectedTotalCents = await getTotal(items);

    const responses = await times(20, () => sendOrder(newGuest(), { items, expectedTotalCents }));

    expect(countByStatus(responses)).toEqual({ 201: 5, 409: 15 });
    expect(await getStock(productId)).toBe(0);
    expect(await countOrders()).toBe(5);
  });

  it('never sells more than there is when buyers want different quantities', async () => {
    const productId = await addProduct({ stock: 10 });
    const orders = await Promise.all(
      [6, 7, 6, 7, 6, 7].map(async (quantity) => {
        const items = [{ productId, quantity }];
        return { items, expectedTotalCents: await getTotal(items) };
      }),
    );

    const responses = await Promise.all(orders.map((order) => sendOrder(newGuest(), order)));

    // Whoever comes first leaves too few for all the others.
    expect(countByStatus(responses)).toEqual({ 201: 1, 409: 5 });
    const { sold } = await db('order_items').sum({ sold: 'quantity' }).first();
    expect(Number(sold) + (await getStock(productId))).toBe(10);
  });

  it('does not deadlock when carts hold the same products in a different order', async () => {
    const a = await addProduct({ stock: 50 });
    const b = await addProduct({ stock: 50 });
    const forward = [a, b].map((productId) => ({ productId, quantity: 1 }));
    const backward = forward.toReversed();
    const expectedTotalCents = await getTotal(forward);

    const responses = await times(20, (_, index) =>
      sendOrder(newGuest(), { items: index % 2 ? forward : backward, expectedTotalCents }),
    );

    expect(countByStatus(responses)).toEqual({ 201: 20 });
    expect([await getStock(a), await getStock(b)]).toEqual([30, 30]);
  });

  it('creates one order when the same request arrives five times at once', async () => {
    const productId = await addProduct({ stock: 1 });
    const guest = newGuest();
    await guest.get('/api/products'); // gets the guest cookie, as opening the store does
    const items = [{ productId, quantity: 1 }];
    const order = { key: randomUUID(), items, expectedTotalCents: await getTotal(items) };

    const responses = await times(5, () => sendOrder(guest, order));

    expect(countByStatus(responses)).toEqual({ 200: 4, 201: 1 });
    expect(new Set(responses.map(({ body }) => body.id)).size).toBe(1);
    expect(await countOrders()).toBe(1);
    expect(await getStock(productId)).toBe(0);
  });

  it('creates one order when the same key arrives with two different carts at once', async () => {
    const guest = newGuest();
    await guest.get('/api/products');
    const key = randomUUID();
    const orders = await times(2, async () => {
      const items = [{ productId: await addProduct({ stock: 1 }), quantity: 1 }];
      return { key, items, expectedTotalCents: await getTotal(items) };
    });

    const responses = await Promise.all(orders.map((order) => sendOrder(guest, order)));

    expect(countByStatus(responses)).toEqual({ 201: 1, 422: 1 });
    expect(await countOrders()).toBe(1);
  });

  it('returns stock once when an order is cancelled several times at once', async () => {
    const productId = await addProduct({ stock: 10 });
    const guest = newGuest();
    const { body: order } = await placeOrder(guest, [{ productId, quantity: 4 }]);

    const responses = await times(5, () =>
      guest.patch(`/api/orders/${order.id}/status`).send({ status: 'cancelled' }),
    );

    expect(countByStatus(responses)).toEqual({ 200: 1, 409: 4 });
    expect(await getStock(productId)).toBe(10);
  });

  it('does not deadlock when orders with the same products are cancelled together', async () => {
    const a = await addProduct({ stock: 50 });
    const b = await addProduct({ stock: 50 });
    const forward = [a, b].map((productId) => ({ productId, quantity: 1 }));
    const guest = newGuest();
    const placed = [];
    for (let i = 0; i < 20; i++) {
      placed.push(await placeOrder(guest, i % 2 ? forward : forward.toReversed()));
    }

    const responses = await Promise.all(
      placed.map(({ body }) =>
        guest.patch(`/api/orders/${body.id}/status`).send({ status: 'cancelled' }),
      ),
    );

    expect(countByStatus(responses)).toEqual({ 200: 20 });
    expect([await getStock(a), await getStock(b)]).toEqual([50, 50]);
  });
});
