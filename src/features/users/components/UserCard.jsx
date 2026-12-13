import { Link, useLocation } from 'react-router-dom';
import { Avatar, Checkbox } from '@/components/ui';
import { ROUTES } from '@/constants/routes';
import { formatDate } from '@/utils/format';
import { RoleBadge, StatusBadge } from './Badges';
import { RowActions } from './RowActions';

/** Phone layout for one table row: the same data and actions, stacked instead of columnar. */
export function UserCard({ row, selectable }) {
  const user = row.original;
  const location = useLocation();
  return (
    <div className={`flex items-start gap-3 p-4 ${row.getIsSelected() ? 'bg-brand-soft/60' : ''}`}>
      {selectable && (
        <Checkbox
          className="mt-3" aria-label={`Select ${user.name}`} checked={row.getIsSelected()}
          disabled={!row.getCanSelect()} onChange={row.getToggleSelectedHandler()}
        />
      )}
      <Avatar name={user.name} />
      <div className="min-w-0 flex-1">
        <Link to={ROUTES.userDetail(user.id)} state={{ fromSearch: location.search }} className="block truncate font-medium">{user.name}</Link>
        <p className="truncate text-sm text-muted">{user.email}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <RoleBadge role={user.role} /> <StatusBadge status={user.status} />
          <span className="text-xs text-muted">Joined {formatDate(user.createdAt)}</span>
        </div>
      </div>
      <RowActions user={user} />
    </div>
  );
}
