import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { notificationsApi } from './notifications.api';
import { clearReadInCache, readAllInCache, removeInCache, restoreNotifications, setReadInCache, snapshotNotifications } from './optimistic';

export const useNotifications = (params, options = {}) =>
  useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: ({ signal }) => notificationsApi.list(params, signal),
    placeholderData: keepPreviousData,
    staleTime: STALE.prefetch,
    ...options,
  });

// The badge polls while the tab is visible; the server is cheap and the number is small.
export const useUnreadCount = () =>
  useQuery({
    queryKey: queryKeys.notifications.unread, queryFn: notificationsApi.unreadCount,
    refetchInterval: 30_000, staleTime: 15_000,
  });

const KEY = ['notifications', 'mutation'];

// Same pattern as the user mutations: edit the cache first, restore it if the request fails,
// and refetch once the last in-flight mutation settles. Callers toast their own failure.
function useNotificationMutation(fn, optimistic) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: KEY,
    meta: { silent: true },
    mutationFn: fn,
    onMutate: async (vars) => {
      const snapshot = await snapshotNotifications(qc);
      optimistic(qc, vars);
      return { snapshot };
    },
    onError: (_e, _v, ctx) => restoreNotifications(qc, ctx?.snapshot),
    onSettled: () => {
      if (qc.isMutating({ mutationKey: KEY }) <= 1) qc.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export const useSetRead = () =>
  useNotificationMutation(({ id, read }) => notificationsApi.setRead(id, read), (qc, { id, read }) => setReadInCache(qc, id, read));
export const useDeleteNotification = () =>
  useNotificationMutation(notificationsApi.remove, (qc, id) => removeInCache(qc, id));
export const useReadAll = () => useNotificationMutation(notificationsApi.readAll, readAllInCache);
export const useClearRead = () => useNotificationMutation(notificationsApi.clearRead, clearReadInCache);
