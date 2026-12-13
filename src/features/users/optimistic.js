import { queryKeys } from '@/lib/queryKeys';

// Cache surgery for optimistic user updates. Lists are { data, meta }, details are a user.
// Everything here only edits the cache: the server stays the source of truth, and the
// caller invalidates afterwards so any difference (skipped rows, new totals) reconciles.

const lists = { queryKey: queryKeys.users.lists() };

/** Stop in-flight refetches from overwriting the optimistic state, then capture a snapshot. */
export async function snapshotUsers(qc) {
  await qc.cancelQueries({ queryKey: queryKeys.users.all });
  return qc.getQueriesData({ queryKey: queryKeys.users.all });
}

/** Put every cached user query back exactly as it was before the optimistic change. */
export function restoreUsers(qc, snapshot) {
  snapshot?.forEach(([key, data]) => qc.setQueryData(key, data));
}

/** Apply `patch` to the given users in every cached list and detail. */
export function patchUsers(qc, ids, patch) {
  const set = new Set(ids);
  qc.setQueriesData(lists, (old) =>
    old && { ...old, data: old.data.map((u) => (set.has(u.id) ? { ...u, ...patch } : u)) });
  ids.forEach((id) => qc.setQueryData(queryKeys.users.detail(id), (old) => old && { ...old, ...patch }));
}

/** Drop the given users from every cached list and fix the totals the pager shows. */
export function removeUsers(qc, ids) {
  const set = new Set(ids);
  qc.setQueriesData(lists, (old) => {
    if (!old) return old;
    const data = old.data.filter((u) => !set.has(u.id));
    const removed = old.data.length - data.length;
    if (!removed) return old;
    const total = Math.max(0, old.meta.total - removed);
    return { data, meta: { ...old.meta, total, totalPages: Math.max(1, Math.ceil(total / old.meta.pageSize)) } };
  });
}

/** What a bulk action does to the rows it targets. */
export function applyBulk(qc, { action, ids, role }) {
  if (action === 'delete') return removeUsers(qc, ids);
  const patch = { activate: { status: 'active' }, suspend: { status: 'suspended' }, 'set-role': { role } }[action];
  if (patch) patchUsers(qc, ids, patch);
}
