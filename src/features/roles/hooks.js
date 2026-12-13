import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { rolesApi } from './roles.api';

export const useRoles = () =>
  useQuery({ queryKey: queryKeys.roles.all, queryFn: rolesApi.list, staleTime: STALE.static });

/**
 * Save edited roles. `changes` is { roleName: permissions[] }. The matrix updates at once;
 * if any request fails the cached matrix is restored and the page is refetched, because
 * some roles may have been saved while others were not.
 */
export function useSaveRoles() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: async (changes) => {
      const entries = Object.entries(changes);
      const results = await Promise.allSettled(entries.map(([role, perms]) => rolesApi.update(role, perms)));
      const failed = results.findIndex((r) => r.status === 'rejected');
      if (failed !== -1) throw Object.assign(results[failed].reason, { failedRole: entries[failed][0] });
      return results.map((r) => r.value);
    },
    onMutate: async (changes) => {
      await qc.cancelQueries({ queryKey: queryKeys.roles.all });
      const snapshot = qc.getQueryData(queryKeys.roles.all);
      qc.setQueryData(queryKeys.roles.all, (old) => old && {
        ...old, roles: old.roles.map((r) => (changes[r.role] ? { ...r, permissions: changes[r.role] } : r)),
      });
      return { snapshot };
    },
    onError: (_e, _v, ctx) => ctx?.snapshot && qc.setQueryData(queryKeys.roles.all, ctx.snapshot),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.roles.all }),
  });
}
