import { createHash } from 'node:crypto';
import { buildQuote } from '../cart/quote.js';
import { db } from '../db.js';
import { AppError, conflict, notFound } from '../http/errors.js';
import {
  findProductsForUpdate,
  returnToStock,
  takeFromStock,
} from '../products/products.repository.js';
import { canChangeStatus } from './order-status.js';
import {
  findExpiredOrders,
  findOrder,
  findOrderItems,
  findRequestHash,
  insertOrder,
  lockIdempotencyKey,
  lockOrder,
  updateStatus,
} from './orders.repository.js';

/**
 * Sums up what the customer asked for. The expected total is left out: after a price change, a retry
 * of the same cart still means the same order.
 */
function hashRequest(customer, items) {
  const request = [customer, items.toSorted((a, b) => a.productId - b.productId)];
  return createHash('sha256').update(JSON.stringify(request)).digest('hex');
}

/**
 * Places an order. Everything happens in one transaction: either the order is saved and the
 * stock is reduced, or nothing changes at all.
 *
 * Returns { order, created }. "created" is false when this checkout attempt already has an order.
 */
export function placeOrder({ guestId, idempotencyKey, customer, items, expectedTotalCents }) {
  const requestHash = hashRequest(customer, items);
  return db.transaction(async (trx) => {
    // When a request is sent twice, the second one waits here until the first has finished, and
    // then finds its order.
    await lockIdempotencyKey(trx, guestId, idempotencyKey);
    const existing = await findOrder(trx, {
      guest_id: guestId,
      idempotency_key: idempotencyKey,
    });
    if (existing) {
      // Orders saved before the hash was stored have none and are returned as they are.
      const savedHash = await findRequestHash(trx, existing.id);
      if (savedHash && savedHash !== requestHash) {
        throw new AppError(
          422,
          'IDEMPOTENCY_KEY_REUSED',
          'An order with other details was already placed with this key.',
          { orderId: existing.id },
        );
      }
      return { order: existing, created: false };
    }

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
    const id = await insertOrder(trx, {
      guestId,
      idempotencyKey,
      requestHash,
      customer,
      quote,
    });
    return { order: await findOrder(trx, { id }), created: true };
  });
}

/**
 * Moves an order to its next status. Cancelling puts the items back in stock. Without a guestId the
 * order of any guest can be changed, which is for staff only.
 */
export function changeStatus({ guestId, orderId, status }) {
  return db.transaction(async (trx) => {
    const where = guestId ? { id: orderId, guest_id: guestId } : { id: orderId };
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

/** Cancels orders that were not paid in time, so that they stop holding stock. */
export function expireUnpaidOrders(ttlMinutes) {
  return db.transaction(async (trx) => {
    const ids = await findExpiredOrders(trx, ttlMinutes);
    if (ids.length === 0) return 0;

    for (const id of ids) await updateStatus(trx, id, 'cancelled');
    // All items at once, so that the product rows are locked in id order.
    await returnToStock(trx, await findOrderItems(trx, ids));
    return ids.length;
  });
}
