import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { App } from '../src/App.jsx';
import { routes } from '../src/routes.jsx';
import { startFakeApi } from './fake-api.js';

/** Opens the whole app at a path, as a browser would, with a cart saved from an earlier visit. */
export function renderApp(path, { cart, api = startFakeApi() } = {}) {
  if (cart) localStorage.setItem('cart', JSON.stringify(cart));

  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<App router={router} queryClient={queryClient} />);

  return { api, router, user: userEvent.setup(), unmount: view.unmount };
}

export const getSavedCart = () => JSON.parse(localStorage.getItem('cart'));
