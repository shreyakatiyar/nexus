import { queryKeys } from '@/lib/queryKeys';

// Optimistic edits to cached notification lists and the unread badge. Lists are
// { data, meta: { total, unread, page, pageSize, totalPages } }; the badge is a number.
// The server stays the source of truth: callers invalidate once the request settles.

export async function snapshotNotifications(qc) {
  await qc.cancelQueries({ queryKey: queryKeys.notifications.all });
  return qc.getQueriesData({ queryKey: queryKeys.notifications.all });
}

export function restoreNotifications(qc, snapshot) {
  snapshot?.forEach(([key, data]) => qc.setQueryData(key, data));
}

const onlyUnread = (key) => key[2]?.filter === 'unread';

function editLists(qc, edit) {
  qc.getQueriesData({ queryKey: queryKeys.notifications.lists() }).forEach(([key, old]) => {
    if (old) qc.setQueryData(key, edit(old, onlyUnread(key)));
  });
}

const withTotals = (old, data, totalDelta, unreadDelta) => {
  const total = Math.max(0, old.meta.total + totalDelta);
  return { data, meta: { ...old.meta, total, unread: Math.max(0, old.meta.unread + unreadDelta), totalPages: Math.max(1, Math.ceil(total / old.meta.pageSize)) } };
};

const adjustBadge = (qc, delta) =>
  qc.setQueryData(queryKeys.notifications.unread, (n) => (typeof n === 'number' ? Math.max(0, n + delta) : n));

/** Mark one notification read or unread. In the Unread tab a read item leaves the list. */
export function setReadInCache(qc, id, read) {
  let changed = 0;
  editLists(qc, (old, unreadTab) => {
    const item = old.data.find((n) => n.id === id);
    if (!item || item.read === read) return old;
    changed = read ? -1 : 1;
    if (unreadTab && read) return withTotals(old, old.data.filter((n) => n.id !== id), -1, -1);
    return withTotals({ ...old }, old.data.map((n) => (n.id === id ? { ...n, read } : n)), 0, read ? -1 : 1);
  });
  if (changed) adjustBadge(qc, changed);
}

export function removeInCache(qc, id) {
  let wasUnread = false;
  editLists(qc, (old) => {
    const item = old.data.find((n) => n.id === id);
    if (!item) return old;
    wasUnread = !item.read;
    return withTotals(old, old.data.filter((n) => n.id !== id), -1, item.read ? 0 : -1);
  });
  if (wasUnread) adjustBadge(qc, -1);
}

export function readAllInCache(qc) {
  editLists(qc, (old, unreadTab) => (unreadTab
    ? withTotals(old, [], -old.meta.total, -old.meta.unread)
    : withTotals(old, old.data.map((n) => ({ ...n, read: true })), 0, -old.meta.unread)));
  qc.setQueryData(queryKeys.notifications.unread, 0);
}

export function clearReadInCache(qc) {
  editLists(qc, (old) => {
    const data = old.data.filter((n) => !n.read);
    return withTotals(old, data, data.length - old.data.length, 0);
  });
}
