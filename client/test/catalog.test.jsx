import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { LAMP, server, startFakeApi } from './fake-api.js';
import { getSavedCart, renderApp } from './render-app.jsx';

const findCard = async (name) => (await screen.findByRole('heading', { name })).closest('li');

describe('catalog', () => {
  it('shows each product with its price and stock', async () => {
    renderApp('/');

    const notebook = within(await findCard('Notebook'));
    expect(notebook.getByText('$18.00')).toBeVisible();
    expect(notebook.getByText('In stock')).toBeVisible();
    expect(within(await findCard('Lamp')).getByText('3 left')).toBeVisible();

    const clock = within(await findCard('Clock'));
    expect(clock.getByText('Sold out')).toBeVisible();
    expect(clock.getByRole('button')).toBeDisabled();
  });

  it('adds products to the cart, up to the number in stock', async () => {
    const { user } = renderApp('/');
    const button = within(await findCard('Lamp')).getByRole('button');

    await user.click(button);
    expect(button).toHaveTextContent('Add another (1 in cart)');
    expect(screen.getByRole('link', { name: 'Cart 1' })).toBeVisible();

    await user.click(button);
    await user.click(button);
    expect(button).toHaveTextContent('All 3 in your cart');
    expect(button).toBeDisabled();
    expect(getSavedCart()).toEqual([{ productId: LAMP, quantity: 3 }]);
  });

  it('filters by category and keeps the filter in the address', async () => {
    const { user, router } = renderApp('/');

    await user.click(await screen.findByRole('link', { name: 'Paper' }));

    expect(screen.getByRole('heading', { name: 'Notebook' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Lamp' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?category=Paper');
  });

  it('explains a failure and loads the products on the second try', async () => {
    const api = startFakeApi();
    server.use(
      http.get('/api/products', () => new HttpResponse(null, { status: 500 }), { once: true }),
    );
    const { user } = renderApp('/', { api });

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Notebook' })).toBeVisible();
  });

  it('loads the products by itself when the connection is back', async () => {
    const api = startFakeApi();
    server.use(http.get('/api/products', () => HttpResponse.error(), { once: true }));
    renderApp('/', { api });
    window.dispatchEvent(new Event('offline'));
    expect(await screen.findByRole('alert')).toHaveTextContent('The store is not answering');

    window.dispatchEvent(new Event('online'));

    expect(await screen.findByRole('heading', { name: 'Notebook' })).toBeVisible();
  });
});
