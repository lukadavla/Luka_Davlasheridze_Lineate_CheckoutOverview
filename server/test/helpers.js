import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db.js';

// Importing this file is enough to get a clean database for every test.
beforeEach(() => db.raw('TRUNCATE order_items, orders, products RESTART IDENTITY'));
afterAll(() => db.destroy());

export { db };

const app = createApp();

/** Like a separate browser: it keeps its cookie, so the API sees one and the same guest. */
export const newGuest = () => request.agent(app);

/** Adds a product and returns its id. */
export async function addProduct(columns = {}) {
  const [{ id }] = await db('products')
    .insert({
      slug: randomUUID(),
      name: 'Notebook',
      description: 'A5, 160 pages',
      category: 'Paper',
      image_url: '/products/notebook.svg',
      price_cents: 1000,
      stock: 10,
      ...columns,
    })
    .returning('id');
  return id;
}

export async function getStock(productId) {
  const { stock } = await db('products').where({ id: productId }).first('stock');
  return stock;
}

export async function countOrders() {
  const { count } = await db('orders').count().first();
  return Number(count);
}

export const customer = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: '12 St James Square',
  city: 'London',
  postalCode: 'SW1Y 4JH',
  country: 'United Kingdom',
};

export async function getTotal(items) {
  const { body } = await newGuest().post('/api/cart/quote').send({ items });
  return body.totalCents;
}

export function sendOrder(guest, { key = randomUUID(), ...body }) {
  return guest
    .post('/api/orders')
    .set('Idempotency-Key', key)
    .send({ customer, ...body });
}

/** The normal path: see the total first, then place the order. */
export async function placeOrder(guest, items) {
  return sendOrder(guest, { items, expectedTotalCents: await getTotal(items) });
}
