import { Router } from 'express';
import { db } from '../db.js';
import { notFound } from '../http/errors.js';
import { parse } from '../http/parse.js';
import { findOrder, listOrders } from './orders.repository.js';
import {
  changeStatusSchema,
  orderIdSchema,
  placeOrderHeadersSchema,
  placeOrderSchema,
} from './orders.schema.js';
import { changeStatus, placeOrder } from './orders.service.js';

export const ordersRouter = Router();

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
    .json(order);
});

ordersRouter.get('/:id', async (req, res) => {
  const order = await findOrder(db, { id: req.params.id, guest_id: req.guestId });
  if (!order) throw notFound('Order');
  res.json(order);
});

ordersRouter.patch('/:id/status', async (req, res) => {
  const { status } = parse(changeStatusSchema, req.body);
  res.json(await changeStatus({ guestId: req.guestId, orderId: req.params.id, status }));
});
