import { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { clearReadInCache, readAllInCache, removeInCache, restoreNotifications, setReadInCache, snapshotNotifications } from './optimistic';

const n = (id, read) => ({ id, read, title: id });
const allKey = queryKeys.notifications.list({ filter: 'all', page: 1, pageSize: 10 });
const unreadKey = queryKeys.notifications.list({ filter: 'unread', page: 1, pageSize: 10 });
let qc;
const all = () => qc.getQueryData(allKey);
const unread = () => qc.getQueryData(unreadKey);
const badge = () => qc.getQueryData(queryKeys.notifications.unread);

beforeEach(() => {
  qc = new QueryClient();
  qc.setQueryData(allKey, { data: [n('a', false), n('b', false), n('c', true)], meta: { page: 1, pageSize: 10, total: 3, unread: 2, totalPages: 1 } });
  qc.setQueryData(unreadKey, { data: [n('a', false), n('b', false)], meta: { page: 1, pageSize: 10, total: 2, unread: 2, totalPages: 1 } });
  qc.setQueryData(queryKeys.notifications.unread, 2);
});

describe('optimistic notification cache', () => {
  it('marking read updates the item, the counts and the badge; the Unread tab drops it', () => {
    setReadInCache(qc, 'a', true);
    expect(all().data[0].read).toBe(true);
    expect(all().meta).toMatchObject({ total: 3, unread: 1 });
    expect(unread().data.map((x) => x.id)).toEqual(['b']);
    expect(unread().meta).toMatchObject({ total: 1, unread: 1 });
    expect(badge()).toBe(1);
  });
  it('marking unread raises the badge again', () => {
    setReadInCache(qc, 'c', false);
    expect(all().meta.unread).toBe(3);
    expect(badge()).toBe(3);
  });
  it('setting the state an item already has changes nothing', () => {
    setReadInCache(qc, 'c', true);
    expect(badge()).toBe(2);
  });
  it('deleting an unread item lowers total, unread and the badge; a read one only the total', () => {
    removeInCache(qc, 'a');
    expect(all().meta).toMatchObject({ total: 2, unread: 1 });
    expect(badge()).toBe(1);
    removeInCache(qc, 'c');
    expect(all().meta).toMatchObject({ total: 1, unread: 1 });
    expect(badge()).toBe(1);
  });
  it('read-all zeroes everything', () => {
    readAllInCache(qc);
    expect(all().data.every((x) => x.read)).toBe(true);
    expect(unread().data).toEqual([]);
    expect(badge()).toBe(0);
  });
  it('clear-read removes only read items', () => {
    clearReadInCache(qc);
    expect(all().data.map((x) => x.id)).toEqual(['a', 'b']);
    expect(all().meta.total).toBe(2);
  });
  it('rolls back exactly', async () => {
    const snap = await snapshotNotifications(qc);
    readAllInCache(qc);
    removeInCache(qc, 'b');
    restoreNotifications(qc, snap);
    expect(all().meta).toMatchObject({ total: 3, unread: 2 });
    expect(unread().data).toHaveLength(2);
    expect(badge()).toBe(2);
  });
});
