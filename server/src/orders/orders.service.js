import { buildQuote } from '../cart/quote.js';
import { db } from '../db.js';
import { conflict, notFound } from '../http/errors.js';
import {
  findProductsForUpdate,
  returnToStock,
  takeFromStock,
} from '../products/products.repository.js';
import { canChangeStatus } from './order-status.js';
import {
  findOrder,
  insertOrder,
  lockIdempotencyKey,
  lockOrder,
  updateStatus,
} from './orders.repository.js';

/**
 * Places an order. Everything happens in one transaction: either the order is saved and the
 * stock is reduced, or nothing changes at all.
 *
 * Returns { order, created }. "created" is false when this checkout attempt already has an order.
 */
export function placeOrder({ guestId, idempotencyKey, customer, items, expectedTotalCents }) {
  return db.transaction(async (trx) => {
    // When a request is sent twice, the second one waits here until the first has finished, and
    // then finds its order.
    await lockIdempotencyKey(trx, guestId, idempotencyKey);
    const existing = await findOrder(trx, {
      guest_id: guestId,
      idempotency_key: idempotencyKey,
    });
    if (existing) return { order: existing, created: false };

    // From here until commit, nobody else can sell these products.
    const products = await findProductsForUpdate(
      trx,
      items.map((item) => item.productId),
    );

    const quote = buildQuote(items, products);
    if (!quote.canOrder) {
      throw conflict(
        'ITEMS_UNAVAILABLE',
        'Some items are not available in the quantity you asked for.',
        quote.lines
          .filter((line) => line.problem)
          .map(({ productId, name, quantity, stock, problem }) => ({
            productId,
            name,
            requested: quantity,
            available: stock,
            problem,
          })),
      );
    }
    if (quote.totalCents !== expectedTotalCents) {
      throw conflict('TOTAL_CHANGED', 'The total has changed since you last saw it.', {
        expectedTotalCents,
        totalCents: quote.totalCents,
      });
    }

    await takeFromStock(trx, items);
    const id = await insertOrder(trx, { guestId, idempotencyKey, customer, quote });
    return { order: await findOrder(trx, { id }), created: true };
  });
}

/** Moves an order to its next status. Cancelling puts the items back in stock. */
export function changeStatus({ guestId, orderId, status }) {
  return db.transaction(async (trx) => {
    const where = { id: orderId, guest_id: guestId };
    await lockOrder(trx, where);
    const order = await findOrder(trx, where);
    if (!order) throw notFound('Order');

    if (!canChangeStatus(order.status, status)) {
      throw conflict(
        'STATUS_NOT_ALLOWED',
        `This order is ${order.status}, so it cannot be changed to ${status}.`,
        { nextStatuses: order.nextStatuses },
      );
    }

    await updateStatus(trx, orderId, status);
    if (status === 'cancelled') await returnToStock(trx, order.items);
    return findOrder(trx, where);
  });
}
