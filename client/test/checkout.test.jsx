import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it, onTestFinished } from 'vitest';
import { LAMP, NOTEBOOK, server } from './fake-api.js';
import { changeCartInOtherTab, getSavedCart, renderApp } from './render-app.jsx';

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

/** Keeps the store from answering orders until the returned function is called. */
function holdOrders() {
  const { promise, resolve } = Promise.withResolvers();
  server.use(http.post('/api/orders', () => promise));
  return resolve;
}

/** An answer to an email address that only the server finds wrong. */
const refuseEmail = () =>
  HttpResponse.json(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Not valid',
        details: [{ field: 'customer.email', message: 'This address does not look right.' }],
      },
    },
    { status: 400 },
  );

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
    server.use(http.post('/api/orders', () => refuseEmail()));

    await fillForm(user);
    await user.click(await findPlaceOrderButton('$21.33'));

    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'This address does not look right.',
    );

    // The store has refused the order, so nothing is left open.
    await user.click(screen.getByRole('link', { name: 'Change the cart' }));
    await screen.findByRole('link', { name: 'Go to checkout' });
    expect(screen.queryByText(/did not confirm your order/)).not.toBeInTheDocument();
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

  it('sends one order when the button is clicked twice', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    const answer = holdOrders();

    await user.dblClick(await findPlaceOrderButton('$21.33'));
    answer();

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orderRequests).toHaveLength(1);
  });

  it('opens the order even if the customer went back to the cart before the answer', async () => {
    const { user } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    const answer = holdOrders();
    await user.click(await findPlaceOrderButton('$21.33'));

    await user.click(screen.getByRole('link', { name: 'Change the cart' }));
    await screen.findByRole('link', { name: 'Go to checkout' });
    expect(screen.queryByText(/did not confirm your order/)).not.toBeInTheDocument();
    answer();

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(await screen.findByRole('link', { name: 'Cart 0' })).toBeVisible();
  });

  it('offers no second order while the first one is on its way', async () => {
    const { user } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    const answer = holdOrders();
    await user.click(await findPlaceOrderButton('$21.33'));

    await user.click(screen.getByRole('link', { name: 'Change the cart' }));
    await user.click(await screen.findByRole('link', { name: 'Go to checkout' }));
    const button = await screen.findByRole('button', { name: 'Placing your order' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    answer();

    expect(
      await screen.findByRole('heading', { name: 'Thank you, your order is in' }),
    ).toBeVisible();
  });

  it('opens the order even if another tab empties the cart before the answer comes', async () => {
    const { user } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    const answer = holdOrders();
    await user.click(await findPlaceOrderButton('$21.33'));

    changeCartInOtherTab([]);
    answer();

    expect(
      await screen.findByRole('heading', { name: 'Thank you, your order is in' }),
    ).toBeVisible();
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

// Both apps share the saved cart, but nothing tells them here what the other one does. In a browser
// this lasts for a few milliseconds.
describe('two tabs that have not heard from each other yet', () => {
  const cart = [{ productId: NOTEBOOK, quantity: 1 }];

  const findInBoth = (role, name) =>
    waitFor(() => {
      const found = screen.getAllByRole(role, { name });
      expect(found).toHaveLength(2);
      return found;
    });

  it('keep what one adds to the cart while the other one orders', async () => {
    const { user, api } = renderApp('/checkout', { cart });
    renderApp('/', { api });
    await fillForm(user);
    const answer = holdOrders();

    await user.click(await findPlaceOrderButton('$21.33'));
    await user.click(await screen.findByRole('button', { name: 'Add to cart Lamp' }));
    answer();

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(getSavedCart()).toEqual([{ productId: LAMP, quantity: 1 }]);
  });

  it('create one order when both send the same cart', async () => {
    const { user, api } = renderApp('/checkout', { cart });
    await fillForm(user);
    renderApp('/checkout', { api });
    const answer = holdOrders();

    for (const button of await findInBoth('button', 'Place order for $21.33')) {
      await user.click(button);
    }
    answer();

    await findInBoth('heading', 'Thank you, your order is in');
    expect(api.orderRequests).toHaveLength(2);
    expect(api.orders).toHaveLength(1);
  });
});

describe('an order that gets no answer', () => {
  const findNotice = () => screen.findByText(/The store did not confirm your order/);

  it('is not created twice when it is sent again', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    api.losesNextAnswer = true;
    await user.click(await findPlaceOrderButton('$21.33'));
    expect(await findNotice()).toBeVisible();

    await user.click(await findPlaceOrderButton('$21.33'));

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orderRequests).toHaveLength(2);
    expect(api.orders).toHaveLength(1);
  });

  it('is not created twice after a reload, even if it took the last items', async () => {
    const { user, api, unmount } = renderApp('/checkout', {
      cart: [{ productId: LAMP, quantity: 3 }],
    });
    await fillForm(user);
    api.losesNextAnswer = true;
    await user.click(await findPlaceOrderButton('$270.33'));
    await findNotice();
    expect(api.product(LAMP).stock).toBe(0);
    unmount();

    const reloaded = renderApp('/checkout', { api });
    expect(await findNotice()).toBeVisible();
    await reloaded.user.click(await findPlaceOrderButton('$270.33'));

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orders).toHaveLength(1);
    expect(getSavedCart()).toEqual([]);
  });

  it('is not created twice when the cart changes in between', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    api.losesNextAnswer = true;
    await user.click(await findPlaceOrderButton('$21.33'));
    await findNotice();

    await user.click(screen.getByRole('link', { name: 'Change the cart' }));
    await user.click(await screen.findByRole('button', { name: 'One more Notebook' }));
    await user.click(await screen.findByRole('link', { name: 'Go to checkout' }));
    await user.click(await findPlaceOrderButton('$39.33'));

    // The first order is what comes back. The second notebook is not in it, so it stays in the cart.
    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(screen.getByRole('row', { name: '1 Notebook $18.00' })).toBeVisible();
    expect(screen.getByText(/went through on your first try/)).toBeVisible();
    expect(api.orders).toHaveLength(1);
    expect(getSavedCart()).toEqual([{ productId: NOTEBOOK, quantity: 1 }]);
  });

  it('is not created twice when the cart is emptied and filled again', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    api.losesNextAnswer = true;
    await user.click(await findPlaceOrderButton('$21.33'));
    await findNotice();

    await user.click(screen.getByRole('link', { name: 'Change the cart' }));
    await user.click(await screen.findByRole('button', { name: 'Remove Notebook' }));
    expect(await screen.findByText(/did not confirm your last order/)).toBeVisible();

    await user.click(screen.getByRole('link', { name: 'Shop' }));
    await user.click(await screen.findByRole('button', { name: 'Add to cart Notebook' }));
    await user.click(screen.getByRole('link', { name: /^Cart/ }));
    await user.click(await screen.findByRole('link', { name: 'Go to checkout' }));
    await user.click(await findPlaceOrderButton('$21.33'));

    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orders).toHaveLength(1);
  });

  it('leaves the cart as it is when it was cancelled in the meantime', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    api.losesNextAnswer = true;
    await user.click(await findPlaceOrderButton('$21.33'));
    await findNotice();

    api.orders[0].status = 'cancelled';
    await user.click(await findPlaceOrderButton('$21.33'));
    await screen.findByRole('heading', { name: 'Order 1001' });

    // Nothing was bought, so the items are still there and can be ordered.
    await user.click(await screen.findByRole('link', { name: 'Cart 1' }));
    await user.click(await screen.findByRole('link', { name: 'Go to checkout' }));
    await user.click(await findPlaceOrderButton('$21.33'));
    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orders).toHaveLength(2);
  });

  it('is not created twice when the next try has a mistake in it', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    api.losesNextAnswer = true;
    await user.click(await findPlaceOrderButton('$21.33'));
    await findNotice();

    // The server checks the form before it looks for the order, so this says nothing about it.
    server.use(http.post('/api/orders', () => refuseEmail(), { once: true }));
    await user.click(await findPlaceOrderButton('$21.33'));
    expect(await screen.findByText(/Check the fields marked in red/)).toBeVisible();

    await user.click(await findPlaceOrderButton('$21.33'));
    await screen.findByRole('heading', { name: 'Thank you, your order is in' });
    expect(api.orders).toHaveLength(1);
  });

  it('no longer hides missing stock once the store says that it does not exist', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: LAMP, quantity: 2 }] });
    await fillForm(user);
    server.use(http.post('/api/orders', () => HttpResponse.error(), { once: true }));
    await user.click(await findPlaceOrderButton('$181.33'));
    await findNotice();

    api.product(LAMP).stock = 1;
    await user.click(await findPlaceOrderButton('$181.33'));

    expect(await screen.findByText('Lamp: only 1 left, you have 2 in your cart')).toBeVisible();
    expect(api.orders).toHaveLength(0);
  });

  it('is reported when the connection is gone, and not sent later on its own', async () => {
    const { user, api } = renderApp('/checkout', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    await fillForm(user);
    const button = await findPlaceOrderButton('$21.33');
    server.use(http.post('/api/orders', () => HttpResponse.error(), { once: true }));
    onTestFinished(() => window.dispatchEvent(new Event('online')));

    window.dispatchEvent(new Event('offline'));
    await user.click(button);
    expect(await findNotice()).toBeVisible();

    window.dispatchEvent(new Event('online'));
    await user.click(screen.getByRole('link', { name: 'Orders' }));
    expect(await screen.findByText(/Orders you place in this browser/)).toBeVisible();
    expect(api.orderRequests).toHaveLength(0);
  });
});
