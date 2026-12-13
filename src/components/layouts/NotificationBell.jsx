import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Dropdown, Skeleton } from '@/components/ui';
import { NotificationItem } from '@/features/notifications/components/NotificationItem';
import { useNotifications, useUnreadCount } from '@/features/notifications/hooks';
import { useNotificationActions } from '@/features/notifications/useNotificationActions';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';

const PARAMS = { filter: 'all', page: 1, pageSize: 5 };

function Latest({ close }) {
  const { data, isLoading, error } = useNotifications(PARAMS);
  const act = useNotificationActions();
  return (
    <div className="w-[min(22rem,calc(100vw-2rem))]">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <p className="text-sm font-semibold">Notifications</p>
        <button type="button" className="text-xs text-brand hover:underline disabled:text-muted disabled:no-underline" disabled={!data?.meta.unread} onClick={act.markAll}>Mark all read</button>
      </div>
      {isLoading ? <div className="space-y-2 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        : error ? <p role="alert" className="p-4 text-sm text-danger">Could not load notifications.</p>
          : !data.data.length ? <p className="p-6 text-center text-sm text-muted">Nothing here yet.</p>
            : <ul className="max-h-96 divide-y divide-border overflow-y-auto">{data.data.map((n) => <li key={n.id}><NotificationItem compact item={n} onOpen={(it) => act.open(it, close)} /></li>)}</ul>}
      <Link to={ROUTES.notifications} onClick={close} className="block border-t border-border px-4 py-2.5 text-center text-sm font-medium text-brand hover:bg-surface-muted">View all</Link>
    </div>
  );
}

/** Bell with a live unread badge; the menu loads the latest five on open. */
export function NotificationBell() {
  const allowed = usePermission(P.NOTIFICATIONS_READ);
  const { data: unread = 0 } = useUnreadCount();
  if (!allowed) return null;
  return (
    <Dropdown
      className="p-0"
      trigger={(p) => (
        <button
          {...p} data-testid="bell" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-fg"
        >
          <Bell className="size-[18px]" />
          {unread > 0 && <span data-testid="bell-count" className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-4 font-semibold text-white">{unread > 9 ? '9+' : unread}</span>}
        </button>
      )}
    >
      {(close) => <Latest close={close} />}
    </Dropdown>
  );
}
