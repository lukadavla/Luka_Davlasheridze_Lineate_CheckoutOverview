import { screen, waitFor, within } from '@testing-library/react';
import { delay } from 'msw';
import { http } from 'msw/http';
import { describe, expect, it, vi } from 'vitest';
import { CLOCK, LAMP, NOTEBOOK, server, startFakeApi } from './fake-api.js';
import { changeCartInOtherTab, getSavedCart, renderApp } from './render-app.jsx';

const findLine = async (name) =>
  within((await screen.findByRole('heading', { name })).closest('li'));

const expectTotal = (total) =>
  waitFor(() => expect(screen.getByRole('row', { name: /^Total/ })).toHaveTextContent(total));

describe('cart', () => {
  it('shows the items and the totals that the server calculated', async () => {
    renderApp('/cart', { cart: [{ productId: NOTEBOOK, quantity: 2 }] });

    expect((await findLine('Notebook')).getByText('$36.00')).toBeVisible();
    expect(screen.getByRole('row', { name: 'Subtotal $36.00' })).toBeVisible();
    expect(screen.getByRole('row', { name: 'Shipping $1.11' })).toBeVisible();
    expect(screen.getByRole('row', { name: 'Tax $2.22' })).toBeVisible();
    expect(screen.getByRole('row', { name: 'Total $39.33' })).toBeVisible();
  });

  it('updates the totals when a quantity changes', async () => {
    const { user } = renderApp('/cart', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    const line = await findLine('Notebook');

    await user.click(line.getByRole('button', { name: 'One more Notebook' }));
    await expectTotal('$39.33');

    await user.click(line.getByRole('button', { name: 'One less Notebook' }));
    await expectTotal('$21.33');
    expect(line.getByRole('button', { name: 'One less Notebook' })).toBeDisabled();
  });

  it('accepts a typed quantity and limits it to the stock', async () => {
    const { user } = renderApp('/cart', { cart: [{ productId: NOTEBOOK, quantity: 1 }] });
    const input = (await findLine('Notebook')).getByRole('textbox');

    await user.clear(input);
    await user.type(input, '7{Enter}');
    expect(getSavedCart()).toEqual([{ productId: NOTEBOOK, quantity: 7 }]);

    await user.clear(input);
    await user.type(input, '99');
    await user.tab();
    expect(input).toHaveValue('10');
    expect(getSavedCart()).toEqual([{ productId: NOTEBOOK, quantity: 10 }]);
  });

  it('goes back to the old quantity when the field is left empty or at zero', async () => {
    const { user } = renderApp('/cart', { cart: [{ productId: NOTEBOOK, quantity: 4 }] });
    const input = (await findLine('Notebook')).getByRole('textbox');

    await user.clear(input);
    await user.tab();
    expect(input).toHaveValue('4');

    await user.clear(input);
    await user.type(input, '0{Enter}');
    expect(input).toHaveValue('4');
  });

  it('keeps a sold out item at one or more, whatever is typed', async () => {
    const { user } = renderApp('/cart', { cart: [{ productId: CLOCK, quantity: 2 }] });
    const input = (await findLine('Clock')).getByRole('textbox');

    await user.clear(input);
    await user.type(input, '5{Enter}');
    expect(getSavedCart()).toEqual([{ productId: CLOCK, quantity: 1 }]);
  });

  it('removes items and says when the cart is empty', async () => {
    const { user } = renderApp('/cart', {
      cart: [
        { productId: NOTEBOOK, quantity: 1 },
        { productId: LAMP, quantity: 1 },
      ],
    });

    await user.click(await screen.findByRole('button', { name: 'Remove Notebook' }));
    expect(screen.queryByRole('heading', { name: 'Notebook' })).not.toBeInTheDocument();
    await expectTotal('$92.33');

    await user.click(screen.getByRole('button', { name: 'Remove Lamp' }));
    const heading = screen.getByRole('heading', { name: 'Your cart is empty' });
    expect(heading).toHaveFocus();
  });

  it('blocks checkout while items are short and fixes the cart in one click', async () => {
    const { user } = renderApp('/cart', {
      cart: [
        { productId: LAMP, quantity: 5 },
        { productId: CLOCK, quantity: 1 },
      ],
    });

    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('Lamp: only 3 left, you have 5 in your cart');
    expect(notice).toHaveTextContent('Clock: sold out, you have 1 in your cart');
    expect(screen.getByRole('button', { name: 'Go to checkout' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Change my cart to what is in stock' }));

    expect(await screen.findByRole('link', { name: 'Go to checkout' })).toBeVisible();
    expect(getSavedCart()).toEqual([{ productId: LAMP, quantity: 3 }]);
  });

  it('does not bring back an item that was removed a moment before', async () => {
    const { user } = renderApp('/cart', {
      cart: [
        { productId: NOTEBOOK, quantity: 1 },
        { productId: LAMP, quantity: 5 },
      ],
    });
    const fixButton = await screen.findByRole('button', { name: /Change my cart/ });
    // The new quote never comes, so the page still shows the one with the notebook.
    server.use(http.post('/api/cart/quote', () => delay('infinite')));

    await user.click(screen.getByRole('button', { name: 'Remove Notebook' }));
    await user.click(fixButton);

    expect(getSavedCart()).toEqual([{ productId: LAMP, quantity: 3 }]);
  });

  it('does not call items sold out when an unconfirmed order may hold them', async () => {
    const api = startFakeApi();
    api.product(LAMP).stock = 0;
    renderApp('/cart', {
      api,
      cart: [{ productId: LAMP, quantity: 3 }],
      orderKey: 'a-key-without-an-answer',
    });

    expect(await screen.findByRole('link', { name: 'Go to checkout' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('The store did not confirm your order');
    expect(screen.queryByText('Sold out')).not.toBeInTheDocument();
  });

  it('survives a reload', async () => {
    const { user, unmount, api } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: 'Add to cart Notebook' }));
    unmount();

    renderApp('/cart', { api });
    expect(await screen.findByRole('heading', { name: 'Notebook' })).toBeVisible();
  });

  it('follows changes made in another tab', async () => {
    renderApp('/cart');
    expect(screen.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();

    changeCartInOtherTab([{ productId: NOTEBOOK, quantity: 1 }]);

    expect(await screen.findByRole('heading', { name: 'Notebook' })).toBeVisible();
  });

  it('works without storage, and saves the cart as soon as it can', async () => {
    const refuse = () => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    const { user } = renderApp('/');

    await user.click(await screen.findByRole('button', { name: 'Add to cart Notebook' }));
    await user.click(screen.getByRole('button', { name: 'Add to cart Lamp' }));
    expect(screen.getByRole('link', { name: 'Cart 2' })).toBeVisible();

    vi.restoreAllMocks();
    await user.click(screen.getByRole('button', { name: /^Add .* Lamp$/ }));
    expect(getSavedCart()).toEqual([
      { productId: NOTEBOOK, quantity: 1 },
      { productId: LAMP, quantity: 2 },
    ]);
  });

  it.each([
    ['broken JSON', '{oops'],
    ['something that is not a cart', '{"productId":1}'],
    [
      'impossible items',
      '{"items":[{"productId":1,"quantity":-3},{"productId":"x","quantity":1},null]}',
    ],
  ])('starts empty when the saved cart holds %s', (_, saved) => {
    localStorage.setItem('cart', saved);
    renderApp('/cart');
    expect(screen.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
  });
});
