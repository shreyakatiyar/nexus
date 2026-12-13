import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { useClearRead, useDeleteNotification, useReadAll, useSetRead } from './hooks';

/** Shared by the page and the bell menu. Failures roll back and say so. */
export function useNotificationActions() {
  const navigate = useNavigate();
  const setRead = useSetRead();
  const remove = useDeleteNotification();
  const readAll = useReadAll();
  const clearRead = useClearRead();

  const toggleRead = (item) => setRead.mutate({ id: item.id, read: !item.read }, {
    onError: (e) => toast.error('Could not update notification', `${e.message} The change was reverted.`),
  });
  const open = (item, after) => {
    if (!item.read) setRead.mutate({ id: item.id, read: true }, { onError: () => {} }); // best effort; never blocks navigating
    after?.();
    if (item.href) navigate(item.href);
  };
  const del = (item) => remove.mutate(item.id, {
    onError: (e) => toast.error('Could not delete notification', `${e.message} It was restored.`),
  });
  const markAll = () => readAll.mutate(undefined, {
    onSuccess: ({ affected }) => toast.success(`${affected} notification${affected === 1 ? '' : 's'} marked as read`),
    onError: (e) => toast.error('Could not mark all as read', `${e.message} Nothing was changed.`),
  });
  const clear = () => clearRead.mutate(undefined, {
    onSuccess: ({ affected }) => toast.success(`${affected} read notification${affected === 1 ? '' : 's'} cleared`),
    onError: (e) => toast.error('Could not clear notifications', `${e.message} Nothing was removed.`),
  });
  return { toggleRead, open, del, markAll, clear };
}
