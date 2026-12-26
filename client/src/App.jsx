import { QueryClientProvider } from '@tanstack/react-query';
import { flushSync } from 'react-dom';
import { RouterProvider } from 'react-router';
import { CartProvider } from './cart/CartProvider.jsx';

// With flushSync, a page can ask for a navigation that is on screen at once. The checkout does.
export function App({ router, queryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <RouterProvider router={router} flushSync={flushSync} />
      </CartProvider>
    </QueryClientProvider>
  );
}
