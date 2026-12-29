import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

export const server = setupServer();

export const NOTEBOOK = 1;
export const LAMP = 2;
export const CLOCK = 3;

const NEXT_STATUSES = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const refuse = (status, code, details) =>
  HttpResponse.json({ error: { code, message: `Refused: ${code}`, details } }, { status });

/**
 * A small store kept in memory. Tests change it directly, for example api.product(LAMP).stock = 0.
 * Shipping and tax are fixed amounts that differ from the real rules on purpose: a page can show
 * them only if it takes its totals from the server.
 */
export function startFakeApi() {
  const products = [
    { id: NOTEBOOK, name: 'Notebook', category: 'Paper', priceCents: 1800, stock: 10 },
    { id: LAMP, name: 'Lamp', category: 'Desk', priceCents: 8900, stock: 3 },
    { id: CLOCK, name: 'Clock', category: 'Desk', priceCents: 5400, stock: 0 },
  ].map((product) => ({ ...product, description: 'Useful', imageUrl: '/picture.svg' }));

  const api = {
    orders: [],
    orderRequests: [],
    // Set it to true to have the next order saved, but its answer lost on the way back.
    losesNextAnswer: false,
    product: (id) => products.find((product) => product.id === id),
  };
  const ordersByKey = new Map();

  function getQuote(items) {
    const lines = items.map(({ productId, quantity }) => {
      const { name, imageUrl, priceCents, stock } = api.product(productId);
      const shortage = stock === 0 ? 'OUT_OF_STOCK' : 'NOT_ENOUGH_STOCK';
      return {
        productId,
        name,
        imageUrl,
        unitPriceCents: priceCents,
        quantity,
        lineTotalCents: priceCents * quantity,
        stock,
        problem: quantity > stock ? shortage : null,
      };
    });
    const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
    return {
      lines,
      subtotalCents,
      shippingCents: 111,
      taxCents: 222,
      totalCents: subtotalCents + 333,
      missingForFreeShippingCents: 0,
      canOrder: lines.every((line) => !line.problem),
    };
  }

  const findOrder = (id) => api.orders.find((order) => order.id === id);
  const present = (order) => ({ ...order, nextStatuses: NEXT_STATUSES[order.status] });

  server.use(
    http.get('/api/products', () => HttpResponse.json(products)),

    http.post('/api/cart/quote', async ({ request }) => {
      const { items } = await request.json();
      return HttpResponse.json(getQuote(items));
    }),

    http.post('/api/orders', async ({ request }) => {
      const body = await request.json();
      const key = request.headers.get('Idempotency-Key');
      api.orderRequests.push({ key, body });
      if (ordersByKey.has(key)) {
        const saved = ordersByKey.get(key);
        const asked = JSON.stringify([body.customer, body.items]);
        if (asked !== saved.asked)
          return refuse(422, 'IDEMPOTENCY_KEY_REUSED', { orderId: saved.id });
        return HttpResponse.json(present(saved));
      }

      const quote = getQuote(body.items);
      if (!quote.canOrder) return refuse(409, 'ITEMS_UNAVAILABLE', []);
      if (quote.totalCents !== body.expectedTotalCents) return refuse(409, 'TOTAL_CHANGED');

      for (const { productId, quantity } of body.items) api.product(productId).stock -= quantity;
      const number = 1001 + api.orders.length;
      const { lines, ...totals } = quote;
      const order = {
        ...totals,
        id: `order-${number}`,
        number,
        status: 'pending',
        createdAt: '2026-12-26T10:00:00.000Z',
        customer: body.customer,
        asked: JSON.stringify([body.customer, body.items]),
        items: lines,
        itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      };
      api.orders.push(order);
      ordersByKey.set(key, order);

      if (api.losesNextAnswer) {
        api.losesNextAnswer = false;
        return HttpResponse.error();
      }
      return HttpResponse.json(present(order), { status: 201 });
    }),

    http.get('/api/orders', () => HttpResponse.json(api.orders.map(present))),

    http.get('/api/orders/:id', ({ params }) => {
      const order = findOrder(params.id);
      return order ? HttpResponse.json(present(order)) : refuse(404, 'NOT_FOUND');
    }),

    http.patch('/api/orders/:id/status', async ({ params, request }) => {
      const order = findOrder(params.id);
      const { status } = await request.json();
      if (!NEXT_STATUSES[order.status].includes(status)) return refuse(409, 'STATUS_NOT_ALLOWED');
      order.status = status;
      return HttpResponse.json(present(order));
    }),
  );

  return api;
}
