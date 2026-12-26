import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client.js';

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: ({ signal }) => api.get('/products', { signal }),
  });
}

/**
 * Prices the cart on the server. While a changed cart is being priced, the previous answer stays
 * on screen and isPlaceholderData is true.
 */
export function useQuote(items) {
  return useQuery({
    queryKey: ['quote', items],
    queryFn: ({ signal }) => api.post('/cart/quote', { items }, { signal }),
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useOrders() {
  return useQuery({
    queryKey: ['orders'],
    queryFn: ({ signal }) => api.get('/orders', { signal }),
  });
}

export function useOrder(orderId) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: ({ signal }) => api.get(`/orders/${orderId}`, { signal }),
  });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ idempotencyKey, ...order }) =>
      api.post('/orders', order, { headers: { 'Idempotency-Key': idempotencyKey } }),
    onSuccess: (order) => queryClient.setQueryData(['order', order.id], order),
    // After a refusal as well: it means that a price or the stock is not what the page shows.
    onSettled: () => refreshStockAndOrders(queryClient),
  });
}

export function useChangeOrderStatus(orderId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (status) => api.patch(`/orders/${orderId}/status`, { status }),
    onSuccess: (order) => queryClient.setQueryData(['order', orderId], order),
    onError: () => queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
    onSettled: () => refreshStockAndOrders(queryClient),
  });
}

function refreshStockAndOrders(queryClient) {
  for (const queryKey of [['products'], ['quote'], ['orders']]) {
    queryClient.invalidateQueries({ queryKey });
  }
}
