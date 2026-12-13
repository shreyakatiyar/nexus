import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { usersApi } from './users.api';
import { applyBulk, patchUsers, removeUsers, restoreUsers, snapshotUsers } from './optimistic';

// Module-level so the "no rows yet" fallback keeps a stable identity between renders.
export const NO_USERS = [];

export const useUsers = (params) =>
  useQuery({
    queryKey: queryKeys.users.list(params),
    queryFn: ({ signal }) => usersApi.list(params, signal),
    placeholderData: keepPreviousData, // keep the old page on screen (dimmed) while the next loads
  });

export const useUser = (id) =>
  useQuery({ queryKey: queryKeys.users.detail(id), queryFn: () => usersApi.get(id) });

/** Warm the cache for a profile (row hover/focus) so opening it is instant. */
export function usePrefetchUser() {
  const qc = useQueryClient();
  return (id) => qc.prefetchQuery({
    queryKey: queryKeys.users.detail(id), queryFn: () => usersApi.get(id), staleTime: STALE.prefetch,
  });
}

const MUTATION_KEY = ['users', 'mutation'];

/**
 * Shared mutation wrapper.
 *  - `optimistic(qc, vars)` edits the cache immediately. A snapshot is taken first and
 *    restored if the request fails, so the UI never keeps a change the server rejected.
 *  - After the request settles the user queries are refetched to reconcile with the server,
 *    but only once the last in-flight mutation finishes, so stacked updates do not flicker.
 */
function useUsersMutation(fn, { optimistic, ...options } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MUTATION_KEY,
    mutationFn: fn,
    ...options,
    onMutate: optimistic && (async (vars) => {
      const snapshot = await snapshotUsers(qc);
      optimistic(qc, vars);
      return { snapshot };
    }),
    onError: (error, vars, context) => {
      restoreUsers(qc, context?.snapshot);
      options.onError?.(error, vars, context);
    },
    onSettled: (...args) => {
      if (qc.isMutating({ mutationKey: MUTATION_KEY }) <= 1) qc.invalidateQueries({ queryKey: queryKeys.users.all });
      options.onSettled?.(...args);
    },
  });
}

// Form errors (duplicate email, ...) are shown inline, so the global error toast is skipped.
// Create and form edits are not optimistic: they need server validation and a server id.
export const useCreateUser = () => useUsersMutation(usersApi.create, { meta: { silent: true } });
export const useUpdateUser = () => useUsersMutation(({ id, patch }) => usersApi.update(id, patch), { meta: { silent: true } });

// The remaining actions are one-click and rarely rejected, so they update the UI instantly.
// Their callers show their own "reverted" toast, hence `silent`.
export const useSetUserStatus = () =>
  useUsersMutation(({ id, status }) => usersApi.update(id, { status }), {
    meta: { silent: true },
    optimistic: (qc, { id, status }) => patchUsers(qc, [id], { status }),
  });
export const useDeleteUser = () =>
  useUsersMutation(usersApi.remove, { meta: { silent: true }, optimistic: (qc, id) => removeUsers(qc, [id]) });
export const useBulkUsers = () =>
  useUsersMutation(usersApi.bulk, { meta: { silent: true }, optimistic: applyBulk });
