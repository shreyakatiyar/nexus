import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, UserCheck, UserX, Users } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Avatar, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { PERMISSIONS as P } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { ROLE_OPTIONS } from '@/constants/users';
import { Can } from '@/features/auth/components/Can';
import { formatDate, formatDateTime, formatRelative } from '@/utils/format';
import { RoleBadge, StatusBadge } from './components/Badges';
import { UserFormDrawer } from './components/UserFormDrawer';
import { useUser } from './hooks';
import { useUserMutations } from './useUserMutations';

function Detail({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

export default function UserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user, isLoading, error, refetch } = useUser(id);
  const mutations = useUserMutations();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Return to the list with the filters, sort and page the user came from.
  const back = ROUTES.users + (location.state?.fromSearch ?? '');
  const backLink = (
    <Link to={back} className="mb-3 -ml-1 inline-flex min-h-8 items-center gap-1.5 rounded-md px-1 text-sm text-muted hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden /> Back to users
    </Link>
  );

  if (isLoading) {
    return <>{backLink}<div className="space-y-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-64" /></div></>;
  }
  if (error?.status === 404) {
    return <>{backLink}<Card><EmptyState icon={Users} title="User not found" description="This user may have been deleted." /></Card></>;
  }
  if (error) return <>{backLink}<Card><ErrorState error={error} onRetry={refetch} /></Card></>;

  const suspended = user.status === 'suspended';
  const roleInfo = ROLE_OPTIONS.find((r) => r.value === user.role);

  return (
    <>
      {backLink}
      <PageHeader
        title={<span className="flex items-center gap-3"><Avatar name={user.name} size="lg" /> {user.name}</span>}
        description={user.email}
        actions={
          <>
            <Can permission={P.USERS_UPDATE}>
              <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-4" aria-hidden /> Edit</Button>
              {!user.protected && (
                <Button variant="secondary" onClick={() => mutations.setStatus(user, suspended ? 'active' : 'suspended')}>
                  {suspended ? <><UserCheck className="size-4" aria-hidden /> Activate</> : <><UserX className="size-4" aria-hidden /> Suspend</>}
                </Button>
              )}
            </Can>
            <Can permission={P.USERS_DELETE}>
              {!user.protected && <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" aria-hidden /> Delete</Button>}
            </Can>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <CardBody className="pt-0 sm:pt-0">
            <dl className="divide-y divide-border">
              <Detail label="Status"><StatusBadge status={user.status} /></Detail>
              <Detail label="Department">{user.department}</Detail>
              <Detail label="Joined">{formatDate(user.createdAt)}</Detail>
              <Detail label="Last active">{user.lastActiveAt ? <span title={formatDateTime(user.lastActiveAt)}>{formatRelative(user.lastActiveAt)}</span> : 'Never signed in'}</Detail>
              <Detail label="User ID"><span className="font-mono text-xs">{user.id}</span></Detail>
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Access" description="What this user can do in Nexus" />
          <CardBody className="pt-0 sm:pt-0">
            <RoleBadge role={user.role} />
            <p className="mt-3 text-sm text-muted">{roleInfo?.description}</p>
            {user.protected && <p className="mt-3 rounded-lg bg-info-soft p-3 text-sm text-info">This is a protected demo account. It cannot be deleted, suspended or demoted.</p>}
          </CardBody>
        </Card>
      </div>

      <UserFormDrawer open={editing} user={user} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={confirmDelete} onClose={() => setConfirmDelete(false)} loading={mutations.isDeleting}
        title="Delete user?" confirmLabel="Delete user" description={`${user.name} will lose access immediately. This cannot be undone.`}
        onConfirm={() => mutations.deleteUser(user, { onDone: () => navigate(back, { replace: true }) })}
      />
    </>
  );
}
