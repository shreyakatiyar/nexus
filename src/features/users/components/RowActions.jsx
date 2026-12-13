import { Link, useLocation } from 'react-router-dom';
import { Eye, MoreHorizontal, Pencil, Trash2, UserCheck, UserX } from 'lucide-react';
import { Button, Dropdown, DropdownItem } from '@/components/ui';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { useUsersActions } from '../UsersActionsContext';

/** Per-row menu. Items the user lacks permission for are not offered (the server also enforces). */
export function RowActions({ user }) {
  const { onEdit, onDelete, onToggleStatus } = useUsersActions();
  const canUpdate = usePermission(P.USERS_UPDATE);
  const canDelete = usePermission(P.USERS_DELETE);
  const location = useLocation();
  const suspended = user.status === 'suspended';

  return (
    <Dropdown
      trigger={(p) => <Button variant="ghost" size="icon" aria-label={`Actions for ${user.name}`} {...p}><MoreHorizontal className="size-4" /></Button>}
    >
      {(close) => (
        <>
          <Link
            to={ROUTES.userDetail(user.id)} state={{ fromSearch: location.search }} role="menuitem" onClick={close}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-muted"
          >
            <Eye className="size-4" aria-hidden /> View details
          </Link>
          {canUpdate && <DropdownItem icon={Pencil} onClick={() => { close(); onEdit(user); }}>Edit</DropdownItem>}
          {canUpdate && !user.protected && (
            <DropdownItem icon={suspended ? UserCheck : UserX} onClick={() => { close(); onToggleStatus(user); }}>
              {suspended ? 'Activate' : 'Suspend'}
            </DropdownItem>
          )}
          {canDelete && !user.protected && (
            <DropdownItem icon={Trash2} danger onClick={() => { close(); onDelete(user); }}>Delete</DropdownItem>
          )}
        </>
      )}
    </Dropdown>
  );
}
