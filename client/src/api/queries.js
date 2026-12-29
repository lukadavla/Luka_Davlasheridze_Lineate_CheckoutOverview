import {
  keepPreviousData,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCart } from '../cart/cart-context.js';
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
export function useQuote({ items, orderKey }) {
  return useQuery({
    queryKey: ['quote', items],
    queryFn: ({ signal }) => api.post('/cart/quote', { items }, { signal }),
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
    select: orderKey ? withoutProblems : undefined,
  });
}

/**
 * For a cart whose order was not confirmed. If that order exists, it holds the very items that now
 * seem to be missing. Sending it again settles this, so the stock must not get in the way.
 */
const withoutProblems = (quote) => ({
  ...quote,
  lines: quote.lines.map((line) => ({ ...line, problem: null })),
  canOrder: true,
});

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

const PLACE_ORDER = ['place-order'];

/** True while an order is on its way, no matter which page is open. */
export const useIsPlacingOrder = () => useIsMutating({ mutationKey: PLACE_ORDER }) > 0;

/**
 * Sends an order. If an earlier try with this key already made one with other details, that order is
 * the answer, marked so that the page can say so.
 */
async function sendOrder({ orderKey, order }) {
  try {
    return await api.post('/orders', order, { headers: { 'Idempotency-Key': orderKey } });
  } catch (error) {
    if (error.code !== 'IDEMPOTENCY_KEY_REUSED') throw error;
    const earlier = await api.get(`/orders/${error.details.orderId}`);
    return { ...earlier, isEarlierOrder: true };
  }
}

/**
 * Everything here also runs when the customer has left the checkout page before the answer comes.
 * showOrder opens the page of the finished order.
 */
export function usePlaceOrder(showOrder) {
  const queryClient = useQueryClient();
  const cart = useCart();
  return useMutation({
    mutationKey: PLACE_ORDER,
    mutationFn: sendOrder,
    onSuccess: async (order, { orderKey }) => {
      queryClient.setQueryData(['order', order.id], order);
      // The order has to be on screen before the cart changes. The checkout page would react to an
      // empty cart by going to the cart page.
      await showOrder(order);
      // A retry can bring back an order that was cancelled since. Then nothing was bought.
      cart.finishOrder(orderKey, order.status === 'cancelled' ? [] : order.items);
    },
    onError: (error, { orderKey, isRetry }) => {
      // A refused order does not exist, so the next one gets a new key. After a retry, only a 409
      // proves that. A 400 comes before the server has looked for the order of the first try.
      if (error.status === 409 || (error.isRefusal && !isRetry)) cart.finishOrder(orderKey, []);
    },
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
