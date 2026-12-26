import { beforeEach, describe, expect, it } from 'vitest';
import { canChangeStatus, ORDER_STATUSES } from '../src/orders/order-status.js';
import { addProduct, getStock, newGuest, placeOrder } from './helpers.js';

describe('canChangeStatus', () => {
  it('allows exactly these changes', () => {
    const allowed = ORDER_STATUSES.flatMap((from) =>
      ORDER_STATUSES.filter((to) => canChangeStatus(from, to)).map((to) => `${from} > ${to}`),
    );
    expect(allowed).toEqual([
      'pending > paid',
      'pending > cancelled',
      'paid > shipped',
      'paid > cancelled',
      'shipped > delivered',
    ]);
  });
});

describe('PATCH /api/orders/:id/status', () => {
  let guest;
  let productId;
  let order;
  const setStatus = (status) => guest.patch(`/api/orders/${order.id}/status`).send({ status });

  beforeEach(async () => {
    guest = newGuest();
    productId = await addProduct({ stock: 10 });
    ({ body: order } = await placeOrder(guest, [{ productId, quantity: 3 }]));
  });

  it('takes an order from pending to delivered', async () => {
    for (const status of ['paid', 'shipped', 'delivered']) {
      const { body } = await setStatus(status).expect(200);
      expect(body.status).toBe(status);
    }
    const { body } = await guest.get(`/api/orders/${order.id}`);
    expect(body).toMatchObject({ status: 'delivered', nextStatuses: [] });
    expect(await getStock(productId)).toBe(7);
  });

  it('puts the items back in stock when an order is cancelled', async () => {
    expect(await getStock(productId)).toBe(7);
    await setStatus('cancelled').expect(200);
    expect(await getStock(productId)).toBe(10);
  });

  it('refuses to skip a step or cancel a shipped order', async () => {
    const skipped = await setStatus('delivered').expect(409);
    expect(skipped.body.error).toMatchObject({
      code: 'STATUS_NOT_ALLOWED',
      details: { nextStatuses: ['paid', 'cancelled'] },
    });

    await setStatus('paid');
    await setStatus('shipped');
    await setStatus('cancelled').expect(409);
    expect(await getStock(productId)).toBe(7);
  });

  it('rejects a status that does not exist', async () => {
    await setStatus('lost').expect(400);
  });
});
