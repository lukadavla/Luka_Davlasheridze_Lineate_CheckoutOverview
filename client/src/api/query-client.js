import { QueryClient } from '@tanstack/react-query';

const isOurMistake = (error) => error.status >= 400 && error.status < 500;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Asking again helps when the store is down for a moment, not when the request is wrong.
      queries: { retry: (failures, error) => failures < 2 && !isOurMistake(error) },
    },
  });
}
