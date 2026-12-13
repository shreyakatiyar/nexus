import { toast } from '@/lib/toast';
import { useBulkUsers, useDeleteUser, useSetUserStatus } from './hooks';

const SKIP_REASONS = {
  PROTECTED_ACCOUNT: 'protected demo accounts',
  SELF_ACTION: 'your own account',
  INSUFFICIENT_ROLE: 'accounts with a higher role',
  NOT_FOUND: 'users that no longer exist',
};

/**
 * One-click user actions with their toasts, shared by the list and the detail page.
 * They are optimistic: the table updates at once, and a failure restores the previous
 * state and says so.
 */
export function useUserMutations() {
  const setStatusMutation = useSetUserStatus();
  const remove = useDeleteUser();
  const bulk = useBulkUsers();

  const setStatus = (user, status) =>
    setStatusMutation.mutate({ id: user.id, status }, {
      onSuccess: () => toast.success(status === 'suspended' ? 'User suspended' : 'User activated', user.name),
      onError: (e) => toast.error(`Could not ${status === 'suspended' ? 'suspend' : 'activate'} ${user.name}`, `${e.message} The change was reverted.`),
    });

  // `immediate` closes the confirm dialog right away (the row is already gone from the list);
  // otherwise the caller waits for the server, e.g. before leaving a detail page.
  const deleteUser = (user, { onDone, immediate } = {}) => {
    remove.mutate(user.id, {
      onSuccess: () => { toast.success('User deleted', user.name); if (!immediate) onDone?.(); },
      onError: (e) => toast.error(`Could not delete ${user.name}`, `${e.message} The user was restored.`),
    });
    if (immediate) onDone?.();
  };

  const runBulk = (payload, { onDone } = {}) => {
    bulk.mutate(payload, {
      onSuccess: ({ affected, skipped }) => {
        const reasons = [...new Set(skipped.map((s) => SKIP_REASONS[s.reason] ?? s.reason))];
        toast[affected ? 'success' : 'error'](
          `${affected} user${affected === 1 ? '' : 's'} updated`,
          skipped.length ? `${skipped.length} skipped: ${reasons.join(', ')}.` : undefined,
        );
      },
      onError: (e) => toast.error('Bulk action failed', `${e.message} No changes were kept.`),
    });
    onDone?.(); // the table already shows the result, so the selection can go now
  };

  return { setStatus, deleteUser, runBulk, isDeleting: remove.isPending, isBulkPending: bulk.isPending };
}
