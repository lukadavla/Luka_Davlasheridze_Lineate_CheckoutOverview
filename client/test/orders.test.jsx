import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { startFakeApi } from './fake-api.js';
import { renderApp } from './render-app.jsx';

const order = {
  id: 'order-1001',
  number: 1001,
  status: 'pending',
  createdAt: '2026-12-26T10:00:00.000Z',
  customer: {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    address: '12 St James Square',
    postalCode: 'SW1Y 4JH',
    city: 'London',
    country: 'United Kingdom',
  },
  items: [
    { productId: 1, name: 'Notebook', quantity: 2, unitPriceCents: 1800, lineTotalCents: 3600 },
  ],
  itemCount: 2,
  subtotalCents: 3600,
  shippingCents: 0,
  taxCents: 288,
  totalCents: 3888,
};

let api;
beforeEach(() => {
  api = startFakeApi();
  api.orders.push({ ...order });
});

const getCurrentStep = () =>
  screen.getAllByRole('listitem').find((item) => item.getAttribute('aria-current') === 'step');

describe('order page', () => {
  it('shows what was ordered, for how much and where it goes', async () => {
    renderApp('/orders/order-1001', { api });

    expect(await screen.findByRole('heading', { name: 'Order 1001' })).toBeVisible();
    expect(screen.getByRole('row', { name: '2 Notebook $36.00' })).toBeVisible();
    expect(screen.getByRole('row', { name: 'Shipping Free' })).toBeVisible();
    expect(screen.getByRole('row', { name: 'Total $38.88' })).toBeVisible();
    expect(screen.getByText(/12 St James Square/)).toBeVisible();
    expect(getCurrentStep()).toHaveTextContent('Order placed');
  });

  it('moves through the statuses until the order is delivered', async () => {
    const { user } = renderApp('/orders/order-1001', { api });

    await user.click(await screen.findByRole('button', { name: 'Mark as paid' }));
    await user.click(await screen.findByRole('button', { name: 'Mark as shipped' }));
    expect(getCurrentStep()).toHaveTextContent('Shipped');
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Mark as delivered' }));
    expect(await screen.findByText('delivered')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Store side' })).not.toBeInTheDocument();
  });

  it('asks before cancelling', async () => {
    const { user } = renderApp('/orders/order-1001', { api });

    await user.click(await screen.findByRole('button', { name: 'Cancel order' }));
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(api.orders[0].status).toBe('pending');

    await user.click(screen.getByRole('button', { name: 'Cancel order' }));
    await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }));
    expect(await screen.findByText(/This order is cancelled/)).toBeVisible();
    expect(api.orders[0].status).toBe('cancelled');
  });

  it('stops saying thank you when the new order is cancelled', async () => {
    const justPlaced = { pathname: '/orders/order-1001', state: { justPlaced: true } };
    const { user } = renderApp(justPlaced, { api });
    await screen.findByRole('heading', { name: 'Thank you, your order is in' });

    await user.click(screen.getByRole('button', { name: 'Cancel order' }));
    await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }));

    expect(await screen.findByRole('heading', { name: 'Order 1001' })).toBeVisible();
  });

  it('shows the real status when the order was changed somewhere else', async () => {
    const { user } = renderApp('/orders/order-1001', { api });
    const payButton = await screen.findByRole('button', { name: 'Mark as paid' });

    api.orders[0].status = 'cancelled';
    await user.click(payButton);

    expect(await screen.findByRole('alert')).toHaveTextContent('STATUS_NOT_ALLOWED');
    expect(await screen.findByText(/This order is cancelled/)).toBeVisible();
  });

  it('explains an order that cannot be found', async () => {
    renderApp('/orders/someone-elses', { api });
    expect(await screen.findByRole('heading', { name: 'We cannot find this order' })).toBeVisible();
  });
});

describe('order list', () => {
  it('links to each order', async () => {
    const { user } = renderApp('/orders', { api });

    const link = await screen.findByRole('link', { name: /No\. 1001/ });
    expect(link).toHaveTextContent('2 items');
    expect(link).toHaveTextContent('$38.88');
    expect(link).toHaveTextContent('pending');

    await user.click(link);
    expect(await screen.findByRole('heading', { name: 'Order 1001' })).toBeVisible();
  });

  it('says so when there are no orders', async () => {
    api.orders.length = 0;
    renderApp('/orders', { api });
    expect(await screen.findByText(/Orders you place in this browser/)).toBeVisible();
  });
});

describe('unknown address', () => {
  it('offers a way back to the shop', async () => {
    renderApp('/nothing-here');
    expect(screen.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to the shop' })).toHaveAttribute('href', '/');
  });
});
