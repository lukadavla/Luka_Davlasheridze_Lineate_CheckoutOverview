import { getNextStatuses } from './order-status.js';

const ORDER_COLUMNS = {
  id: 'id',
  number: 'number',
  status: 'status',
  customerName: 'customer_name',
  customerEmail: 'customer_email',
  address: 'address',
  city: 'city',
  postalCode: 'postal_code',
  country: 'country',
  subtotalCents: 'subtotal_cents',
  shippingCents: 'shipping_cents',
  taxCents: 'tax_cents',
  totalCents: 'total_cents',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
};

const ITEM_COLUMNS = {
  productId: 'product_id',
  name: 'product_name',
  unitPriceCents: 'unit_price_cents',
  quantity: 'quantity',
  lineTotalCents: 'line_total_cents',
};

export function listOrders(db, guestId) {
  return db('orders')
    .join('order_items', 'order_items.order_id', 'orders.id')
    .where({ guest_id: guestId })
    .groupBy('orders.id')
    .orderBy('orders.number', 'desc')
    .limit(50)
    .select({
      id: 'orders.id',
      number: 'orders.number',
      status: 'orders.status',
      totalCents: 'orders.total_cents',
      createdAt: 'orders.created_at',
      itemCount: db.raw('sum(order_items.quantity)::int'),
    });
}

/** Finds one order by its columns, for example { id, guest_id }, together with its items. */
export async function findOrder(db, where) {
  const order = await db('orders').select(ORDER_COLUMNS).where(where).first();
  if (!order) return null;

  const { customerName, customerEmail, address, city, postalCode, country, ...rest } = order;
  return {
    ...rest,
    nextStatuses: getNextStatuses(order.status),
    customer: { name: customerName, email: customerEmail, address, city, postalCode, country },
    items: await db('order_items').select(ITEM_COLUMNS).where({ order_id: order.id }).orderBy('id'),
  };
}

/**
 * Makes requests with the same key run one after the other. The order does not exist yet, so there
 * is no row to lock. An advisory lock works on a number instead, here a hash of guest and key.
 */
export function lockIdempotencyKey(trx, guestId, idempotencyKey) {
  return trx.raw('SELECT pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `${guestId} ${idempotencyKey}`,
  ]);
}

/** Locks one order, so two status changes at the same time run one after the other. */
export function lockOrder(trx, where) {
  return trx('orders').select('id').where(where).forUpdate();
}

export async function findRequestHash(db, id) {
  const { request_hash: requestHash } = await db('orders').where({ id }).first('request_hash');
  return requestHash;
}

/** Locks a batch of unpaid orders past their time. Orders someone else is changing are skipped. */
export function findExpiredOrders(trx, ttlMinutes) {
  return trx('orders')
    .where({ status: 'pending' })
    .whereRaw('created_at < now() - make_interval(mins => ?)', [ttlMinutes])
    .orderBy('created_at')
    .limit(100)
    .forUpdate()
    .skipLocked()
    .pluck('id');
}

export function findOrderItems(db, orderIds) {
  return db('order_items').select(ITEM_COLUMNS).whereIn('order_id', orderIds);
}

export async function insertOrder(trx, { guestId, idempotencyKey, requestHash, customer, quote }) {
  const [{ id }] = await trx('orders')
    .insert({
      guest_id: guestId,
      idempotency_key: idempotencyKey,
      request_hash: requestHash,
      customer_name: customer.name,
      customer_email: customer.email,
      address: customer.address,
      city: customer.city,
      postal_code: customer.postalCode,
      country: customer.country,
      subtotal_cents: quote.subtotalCents,
      shipping_cents: quote.shippingCents,
      tax_cents: quote.taxCents,
      total_cents: quote.totalCents,
    })
    .returning('id');

  await trx('order_items').insert(
    quote.lines.map((line) => ({
      order_id: id,
      product_id: line.productId,
      product_name: line.name,
      unit_price_cents: line.unitPriceCents,
      quantity: line.quantity,
    })),
  );
  return id;
}

export function updateStatus(trx, id, status) {
  return trx('orders').where({ id }).update({ status, updated_at: trx.fn.now() });
}
