import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { CartProvider } from './cart/CartProvider.jsx';

export function App({ router, queryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <RouterProvider router={router} />
      </CartProvider>
    </QueryClientProvider>
  );
}
