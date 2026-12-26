import { QueryClient } from '@tanstack/react-query';

// By default, a request made without a connection waits silently and goes out later. For an order,
// that can be long after the customer has given up on it. With "always" it fails at once and the
// page says so.
const networkMode = 'always';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode,
        // "always" switches this off, but pages should recover when the connection is back.
        refetchOnReconnect: true,
        // Asking again helps when the store is down for a moment, not when the request is wrong.
        retry: (failures, error) => failures < 2 && !error.isRefusal,
      },
      mutations: { networkMode },
    },
  });
}
