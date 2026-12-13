import { QueryCache, QueryClient, MutationCache } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { ApiError } from './ApiError';
import { STALE } from './cachePolicy';

const MAX_RETRIES = 2;

// Retry only transient failures (network, 5xx, 429), never 4xx the user must fix.
export const shouldRetry = (failureCount, error) =>
  error instanceof ApiError && error.isRetryable && failureCount < MAX_RETRIES;

// Exponential backoff with jitter, so many clients recovering at once do not stampede.
// A server-provided Retry-After wins when present.
export const retryDelay = (attempt, error) => {
  if (error instanceof ApiError && error.retryAfter) return Math.min(error.retryAfter, 10) * 1000;
  const base = Math.min(1000 * 2 ** attempt, 8000);
  return base / 2 + Math.random() * (base / 2);
};

// The app registers this to re-read permissions when the server says "forbidden":
// an admin may have changed this user's role since the last sign-in.
let forbiddenHandler = () => {};
export const onForbidden = (fn) => { forbiddenHandler = fn; };

const handleForbidden = (error) => {
  if (error instanceof ApiError && error.isForbidden && error.code === 'FORBIDDEN') forbiddenHandler();
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      handleForbidden(error);
      // Surface background-refetch failures only; initial loads render an ErrorState.
      if (query.state.data !== undefined) toast.error('Could not refresh data', error.message);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      handleForbidden(error);
      // Mutations that handle their own errors (e.g. form field errors) opt out.
      if (mutation.meta?.silent) return;
      toast.error('Action failed', error.message);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: STALE.standard,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: shouldRetry,
      retryDelay,
    },
    // Writes are not idempotent, so they are never retried. 'always' makes them fail immediately
    // when offline (and roll back) instead of silently queueing behind a stale optimistic UI.
    mutations: { retry: 0, networkMode: 'always' },
  },
});
