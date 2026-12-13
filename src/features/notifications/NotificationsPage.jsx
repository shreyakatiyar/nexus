import { useSearchParams } from 'react-router-dom';
import { Bell, BellOff } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Pagination } from '@/components/tables';
import { Button, Card, EmptyState, ErrorState, Skeleton, Tabs } from '@/components/ui';
import { NotificationItem } from './components/NotificationItem';
import { useNotifications } from './hooks';
import { useNotificationActions } from './useNotificationActions';

const PAGE_SIZES = [10, 20, 50];

export default function NotificationsPage() {
  const [sp, setSp] = useSearchParams();
  const filter = sp.get('filter') === 'unread' ? 'unread' : 'all';
  const page = Math.max(1, parseInt(sp.get('page') ?? '1', 10) || 1);
  const pageSize = PAGE_SIZES.includes(parseInt(sp.get('pageSize'), 10)) ? parseInt(sp.get('pageSize'), 10) : 20;

  const query = useNotifications({ filter, page, pageSize });
  const act = useNotificationActions();
  const items = query.data?.data ?? [];
  const meta = query.data?.meta;

  const setParams = (mutate) => {
    const next = new URLSearchParams(window.location.search);
    mutate(next);
    setSp(next, { replace: true });
  };
  const tabs = [
    { value: 'all', label: 'All' },
    { value: 'unread', label: meta ? `Unread (${meta.unread})` : 'Unread' },
  ];

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Billing, security and team updates."
        actions={(
          <>
            <Button variant="secondary" onClick={act.markAll} disabled={!meta?.unread}>Mark all as read</Button>
            <Button variant="ghost" onClick={act.clear} disabled={!meta || meta.total === meta.unread}>Clear read</Button>
          </>
        )}
      />
      <Card className="overflow-hidden">
        <Tabs tabs={tabs} value={filter} className="px-3" onChange={(v) => setParams((n) => { n.delete('page'); if (v === 'all') n.delete('filter'); else n.set('filter', v); })} />
        <div role="tabpanel" aria-busy={query.isFetching || undefined} className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {query.isLoading ? (
            <div className="space-y-3 p-4" role="status" aria-label="Loading notifications">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : query.error && !items.length ? (
            <ErrorState error={query.error} onRetry={query.refetch} title="Could not load notifications" />
          ) : !items.length ? (
            <EmptyState
              icon={filter === 'unread' ? BellOff : Bell}
              title={filter === 'unread' ? 'You are all caught up' : 'No notifications'}
              description={filter === 'unread' ? 'New notifications will show up here.' : 'Billing, security and team updates will appear here.'}
            />
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <li key={n.id}><NotificationItem item={n} onOpen={act.open} onToggleRead={act.toggleRead} onDelete={act.del} /></li>
              ))}
            </ul>
          )}
        </div>
        {meta && meta.total > 0 && (
          <Pagination
            page={meta.page} pageSize={meta.pageSize} total={meta.total} totalPages={meta.totalPages} pageSizes={PAGE_SIZES}
            disabled={query.isFetching}
            onPage={(p) => setParams((n) => (p > 1 ? n.set('page', p) : n.delete('page')))}
            onPageSize={(s) => setParams((n) => { n.delete('page'); if (s === 20) n.delete('pageSize'); else n.set('pageSize', s); })}
          />
        )}
      </Card>
    </>
  );
}
