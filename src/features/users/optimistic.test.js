import { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { applyBulk, patchUsers, removeUsers, restoreUsers, snapshotUsers } from './optimistic';

const user = (id, extra) => ({ id, name: id, role: 'viewer', status: 'active', ...extra });
let qc;
const listKey = queryKeys.users.list({ page: 1 });
const list = () => qc.getQueryData(listKey);

beforeEach(() => {
  qc = new QueryClient();
  qc.setQueryData(listKey, { data: [user('a'), user('b'), user('c')], meta: { page: 1, pageSize: 2, total: 5, totalPages: 3 } });
  qc.setQueryData(queryKeys.users.detail('a'), user('a'));
});

describe('optimistic user cache', () => {
  it('patches rows in lists and details only for the given ids', () => {
    patchUsers(qc, ['a'], { status: 'suspended' });
    expect(list().data.map((u) => u.status)).toEqual(['suspended', 'active', 'active']);
    expect(qc.getQueryData(queryKeys.users.detail('a')).status).toBe('suspended');
  });

  it('removes rows and corrects the totals the pager shows', () => {
    removeUsers(qc, ['a', 'b']);
    expect(list().data.map((u) => u.id)).toEqual(['c']);
    expect(list().meta).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('leaves lists that do not contain the ids untouched', () => {
    const before = list();
    removeUsers(qc, ['zzz']);
    expect(list()).toBe(before);
  });

  it('maps bulk actions to cache changes', () => {
    applyBulk(qc, { action: 'set-role', ids: ['b'], role: 'manager' });
    expect(list().data[1].role).toBe('manager');
    applyBulk(qc, { action: 'delete', ids: ['c'] });
    expect(list().data).toHaveLength(2);
  });

  it('restores the exact previous state on rollback', async () => {
    const snap = await snapshotUsers(qc);
    patchUsers(qc, ['a', 'b'], { status: 'suspended' });
    removeUsers(qc, ['c']);
    restoreUsers(qc, snap);
    expect(list().data.map((u) => u.status)).toEqual(['active', 'active', 'active']);
    expect(list().meta.total).toBe(5);
    expect(qc.getQueryData(queryKeys.users.detail('a')).status).toBe('active');
  });
});
