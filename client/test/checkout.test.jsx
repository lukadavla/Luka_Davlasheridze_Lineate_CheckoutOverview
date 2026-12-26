import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { LAMP, NOTEBOOK, server } from './fake-api.js';
import { getSavedCart, renderApp } from './render-app.jsx';

const customer = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: '12 St James Square',
  postalCode: 'SW1Y 4JH',
  city: 'London',
  country: 'United Kingdom',
};

async function fillForm(user) {
  await user.type(screen.getByLabelText('Full name'), customer.name);
  await user.type(screen.getByLabelText('Email'), customer.email);
  await user.type(screen.getByLabelText('Street address'), customer.address);
  await user.type(screen.getByLabelText('Postal code'), customer.postalCode);
  await user.type(screen.getByLabelText('City'), customer.city);
  await user.type(screen.getByLabelText('Country'), customer.country);
}

const findPlaceOrderButton = (total) =>
  screen.findByRole('button', { name: `Place order for ${total}` });

describe('checkout', () => {
  it('places the order, empties the cart and opens the order', async () => {
    const { user, api, router } = renderApp('/checkout', {
      cart: [{ productId: NOTEBOOK, quantity: 2 }],
    });

    await fillForm(user);
    await user.click(await findPlaceOrderButton('$39.33'));

    expect(
      await screen.findByRole('heading', { name: 'Thank you, your order is in' }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/orders/order-1001');
    expect(getSavedCart()).toEqual([]);
    // Ids and quantities only. The total is there to be checked by the server, not to be used.
    expect(api.orderRequests).toEqual([
      {
        key: expect.stringMatching(/^[0-9a-f]{32}$/),
        body: {
          customer,
          items: [{ productId: NOTEBOOK, quantity: 2 }],
          expectedTotalCents: 3933,
        },
      },
    ]);
  });

  it('points out missing fields without sending anything', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });

    await user.type(screen.getByLabelText('Email'), 'ada');
    await user.click(await findPlaceOrderButton('$21.33'));

    const name = screen.getByLabelText('Full name');
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription('Enter your full name.');
    expect(name).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter an email address like name@example.com.',
    );
    expect(api.orderRequests).toHaveLength(0);

    await user.type(name, 'Ada');
    expect(name).toBeValid();
  });

  it('shows a mistake that only the server noticed next to its field', async () => {
    const { user } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    server.use(
      http.post('/api/orders', () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Not valid',
              details: [{ field: 'customer.email', message: 'This address does not look right.' }],
            },
          },
          { status: 400 },
        ),
      ),
    );

    await fillForm(user);
    await user.click(await findPlaceOrderButton('$21.33'));

    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'This address does not look right.',
    );
  });

  it('keeps the form when stock runs out, and orders what is left', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: LAMP, quantity: 2 }] });
    await fillForm(user);
    const button = await findPlaceOrderButton('$181.33');

    api.product(LAMP).stock = 1;
    await user.click(button);

    expect(await screen.findByText('Lamp: only 1 left, you have 2 in your cart')).toBeVisible();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(api.orders).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Change my cart to what is in stock' }));
    await user.click(await findPlaceOrderButton('$92.33'));

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orders[0].customer).toEqual(customer);
    expect(api.orders[0].itemCount).toBe(1);
  });

  it('asks again with the new total when a price changed', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    const button = await findPlaceOrderButton('$21.33');

    api.product(NOTEBOOK).priceCents = 2000;
    await user.click(button);
    expect(await screen.findByText(/A price changed while you were here/)).toBeVisible();

    await user.click(await findPlaceOrderButton('$23.33'));
    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orders).toHaveLength(1);
  });

  it('uses the same key when the store did not answer and the order is sent again', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    const keys = [];
    server.use(
      http.post(
        '/api/orders',
        ({ request }) => {
          keys.push(request.headers.get('Idempotency-Key'));
          return HttpResponse.error();
        },
        { once: true },
      ),
    );

    await fillForm(user);
    await user.click(await findPlaceOrderButton('$21.33'));
    expect(await screen.findByText(/You can safely place the order again/)).toBeVisible();

    await user.click(await findPlaceOrderButton('$21.33'));
    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orderRequests[0].key).toBe(keys[0]);
  });

  it('sends one order when the button is clicked twice', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);

    await user.dblClick(await findPlaceOrderButton('$21.33'));

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orderRequests).toHaveLength(1);
  });

  it('keeps what was typed while the customer looks at the cart', async () => {
    const { user } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);

    await user.click(await screen.findByRole('link', { name: 'Change the cart' }));
    await user.click(await screen.findByRole('link', { name: 'Go to checkout' }));

    expect(screen.getByLabelText('Full name')).toHaveValue(customer.name);
    expect(screen.getByLabelText('Country')).toHaveValue(customer.country);
  });

  it('goes to the cart when there is nothing to check out', async () => {
    const { router } = renderApp('/checkout');
    expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/cart');
  });
});
