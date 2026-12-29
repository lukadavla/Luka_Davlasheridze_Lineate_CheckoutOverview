import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { expireUnpaidOrders } from '../src/orders/orders.service.js';
import {
  addProduct,
  customer,
  db,
  getStock,
  getTotal,
  newGuest,
  placeOrder,
  sendOrder,
} from './helpers.js';

const realStore = (settings) =>
  request.agent(
    createApp({ ...config, demoStoreControls: false, staffToken: 'test-staff', ...settings }),
  );

async function orderOne(guest) {
  const productId = await addProduct({ stock: 10 });
  const items = [{ productId, quantity: 1 }];
  const { body } = await sendOrder(guest, { items, expectedTotalCents: await getTotal(items) });
  return body;
}

describe('who can change a status', () => {
  it('lets a guest cancel, and nothing else', async () => {
    const guest = realStore();
    const order = await orderOne(guest);
    expect(order.nextStatuses).toEqual(['cancelled']);

    const url = `/api/orders/${order.id}/status`;
    await guest.patch(url).send({ status: 'paid' }).expect(403);
    await guest
      .patch(url)
      .set('Authorization', 'Bearer wrong')
      .send({ status: 'paid' })
      .expect(403);
    await guest.patch(url).send({ status: 'cancelled' }).expect(200);
  });

  it('lets staff move the order of any guest', async () => {
    const order = await orderOne(realStore());

    const { body } = await realStore()
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', 'Bearer test-staff')
      .send({ status: 'paid' })
      .expect(200);

    expect(body.status).toBe('paid');
  });
});

describe('limits', () => {
  it('refuses too many orders from one address', async () => {
    const guest = realStore({ orderRateLimit: 2 });
    const productId = await addProduct();
    const items = [{ productId, quantity: 1 }];
    const body = { items, expectedTotalCents: await getTotal(items) };

    await sendOrder(guest, body).expect(201);
    await sendOrder(guest, body).expect(201);
    const refused = await sendOrder(guest, body).expect(429);

    expect(refused.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('refuses more than 20 of one product', async () => {
    const items = [{ productId: await addProduct({ stock: 100 }), quantity: 21 }];
    await newGuest().post('/api/cart/quote').send({ items }).expect(400);
  });
});

describe('a reused idempotency key', () => {
  it('is refused when the address changed', async () => {
    const guest = newGuest();
    const items = [{ productId: await addProduct(), quantity: 1 }];
    const order = { key: randomUUID(), items, expectedTotalCents: await getTotal(items) };

    const first = await sendOrder(guest, order).expect(201);
    const second = await sendOrder(guest, {
      ...order,
      customer: { ...customer, city: 'Leeds' },
    }).expect(422);

    expect(second.body.error).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED',
      details: { orderId: first.body.id },
    });
  });
});

describe('unpaid orders', () => {
  it('are cancelled after their time, and the stock comes back', async () => {
    const productId = await addProduct({ stock: 10 });
    const guest = newGuest();
    const { body: old } = await placeOrder(guest, [{ productId, quantity: 3 }]);
    const { body: paid } = await placeOrder(guest, [{ productId, quantity: 2 }]);
    const { body: recent } = await placeOrder(guest, [{ productId, quantity: 1 }]);
    await guest.patch(`/api/orders/${paid.id}/status`).send({ status: 'paid' }).expect(200);
    await db('orders')
      .whereIn('id', [old.id, paid.id])
      .update({ created_at: db.raw("now() - interval '1 hour'") });

    expect(await expireUnpaidOrders(30)).toBe(1);

    expect(await getStock(productId)).toBe(7);
    const statusOf = async ({ id }) => (await guest.get(`/api/orders/${id}`)).body.status;
    expect(await statusOf(old)).toBe('cancelled');
    expect(await statusOf(paid)).toBe('paid');
    expect(await statusOf(recent)).toBe('pending');
  });
});
