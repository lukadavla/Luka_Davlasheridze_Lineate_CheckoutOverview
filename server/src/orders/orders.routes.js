import { Router } from 'express';
import { db } from '../db.js';
import { forbidden, notFound } from '../http/errors.js';
import { parse } from '../http/parse.js';
import { isStaff } from '../http/staff.js';
import { findOrder, listOrders } from './orders.repository.js';
import {
  changeStatusSchema,
  orderIdSchema,
  placeOrderHeadersSchema,
  placeOrderSchema,
} from './orders.schema.js';
import { changeStatus, placeOrder } from './orders.service.js';

export const ordersRouter = Router();

/** Staff move orders along. Guests can only cancel, unless the demo controls are on. */
const canMoveOrders = (req) => req.app.locals.settings.demoStoreControls || isStaff(req);

/** Offers the caller only the changes they are allowed to make. */
const present = (req, order) =>
  canMoveOrders(req)
    ? order
    : { ...order, nextStatuses: order.nextStatuses.filter((status) => status === 'cancelled') };

ordersRouter.param('id', (req, res, next, id) => {
  next(orderIdSchema.safeParse(id).success ? undefined : notFound('Order'));
});

ordersRouter.get('/', async (req, res) => {
  res.json(await listOrders(db, req.guestId));
});

ordersRouter.post('/', async (req, res) => {
  const { 'idempotency-key': idempotencyKey } = parse(placeOrderHeadersSchema, req.headers);
  const body = parse(placeOrderSchema, req.body);

  const { order, created } = await placeOrder({ guestId: req.guestId, idempotencyKey, ...body });
  res
    .status(created ? 201 : 200)
    .location(`/api/orders/${order.id}`)
    .json(present(req, order));
});

ordersRouter.get('/:id', async (req, res) => {
  const order = await findOrder(db, { id: req.params.id, guest_id: req.guestId });
  if (!order) throw notFound('Order');
  res.json(present(req, order));
});

ordersRouter.patch('/:id/status', async (req, res) => {
  const { status } = parse(changeStatusSchema, req.body);
  if (status !== 'cancelled' && !canMoveOrders(req)) {
    throw forbidden('Only store staff can change an order to this status.');
  }

  const order = await changeStatus({
    // Staff work on the orders of every guest.
    guestId: isStaff(req) ? null : req.guestId,
    orderId: req.params.id,
    status,
  });
  res.json(present(req, order));
});
