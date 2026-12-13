import { Link, useLocation } from 'react-router-dom';
import { Avatar } from '@/components/ui';
import { ROUTES } from '@/constants/routes';
import { usePrefetchUser } from '../hooks';

/** Name + email, linking to the profile. Hovering prefetches the profile data. */
export function NameCell({ user }) {
  const location = useLocation();
  const prefetch = usePrefetchUser();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={user.name} size="sm" />
      <div className="min-w-0">
        <Link
          to={ROUTES.userDetail(user.id)} state={{ fromSearch: location.search }}
          onMouseEnter={() => prefetch(user.id)} onFocus={() => prefetch(user.id)}
          className="block truncate py-1 leading-tight font-medium hover:text-brand hover:underline"
        >
          {user.name}
        </Link>
        <span className="block truncate text-xs text-muted">{user.email}</span>
      </div>
    </div>
  );
}
