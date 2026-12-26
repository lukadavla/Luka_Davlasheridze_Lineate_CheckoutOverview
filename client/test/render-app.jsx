import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { createQueryClient } from '../src/api/query-client.js';
import { App } from '../src/App.jsx';
import { routes } from '../src/routes.jsx';
import { startFakeApi } from './fake-api.js';

/**
 * Opens the whole app at a path, as a browser would. "cart" and "orderKey" are what an earlier
 * visit has left behind: the items in the cart, and the key of an order that got no answer.
 */
export function renderApp(path, { cart, orderKey = null, api = startFakeApi() } = {}) {
  if (cart) localStorage.setItem('cart', JSON.stringify({ items: cart, orderKey }));

  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(<App router={router} queryClient={createTestQueryClient()} />);

  return { api, router, user: userEvent.setup(), unmount: view.unmount };
}

/** The settings of the app, except that failed requests are not repeated. Tests would wait for it. */
function createTestQueryClient() {
  const queryClient = createQueryClient();
  const { queries, ...others } = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({ ...others, queries: { ...queries, retry: false } });
  return queryClient;
}

export const getSavedCart = () => JSON.parse(localStorage.getItem('cart')).items;

/** The browser tells a tab with this event that another one has saved something. */
export function changeCartInOtherTab(items) {
  localStorage.setItem('cart', JSON.stringify({ items, orderKey: null }));
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'cart' })));
}
