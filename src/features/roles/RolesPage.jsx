import { useMemo, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { ROLE_LABELS } from '@/constants/roles';
import { ROLE_TONES } from '@/constants/users';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { toast } from '@/lib/toast';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import { diff, groupPermissions, lockReason, toggle } from './matrix';
import { useRoles, useSaveRoles } from './hooks';

function RoleSummary({ role }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <Badge tone={ROLE_TONES[role.role]}>{ROLE_LABELS[role.role]}</Badge>
        {role.locked && <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock className="size-3" aria-hidden /> Locked</span>}
      </div>
      <p className="mt-3 text-sm text-muted">{role.description}</p>
      <p className="mt-4 text-sm"><span className="text-2xl font-semibold tabular-nums">{formatNumber(role.userCount)}</span> <span className="text-muted">users</span></p>
      <p className="mt-0.5 text-xs text-muted">{role.permissions.length} permissions</p>
    </Card>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading roles">
      <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>
      <Skeleton className="h-96" />
    </div>
  );
}

export default function RolesPage() {
  const { data, isLoading, error, refetch } = useRoles();
  const save = useSaveRoles();
  const canEdit = usePermission(P.ROLES_UPDATE);
  const [draft, setDraft] = useState({}); // { role: permissions[] } for roles with unsaved edits
  const [confirming, setConfirming] = useState(false);

  const groups = useMemo(() => groupPermissions(data?.permissions ?? []), [data?.permissions]);

  if (isLoading) return <><PageHeader title="Roles & Permissions" /><PageSkeleton /></>;
  if (error) return <><PageHeader title="Roles & Permissions" /><Card><ErrorState error={error} onRetry={refetch} /></Card></>;
  if (!data?.roles.length) return <><PageHeader title="Roles & Permissions" /><Card><EmptyState icon={ShieldCheck} title="No roles defined" /></Card></>;

  const { roles, permissions: catalog } = data;
  const current = (role) => draft[role.role] ?? role.permissions;
  const dirty = roles.filter((r) => draft[r.role] && diff(r.permissions, draft[r.role]).added.length + diff(r.permissions, draft[r.role]).removed.length > 0);
  const changeCount = dirty.reduce((n, r) => { const d = diff(r.permissions, draft[r.role]); return n + d.added.length + d.removed.length; }, 0);
  const affectedUsers = dirty.reduce((n, r) => n + r.userCount, 0);

  const onToggle = (role, id) => setDraft((d) => ({ ...d, [role.role]: toggle(catalog, d[role.role] ?? role.permissions, id) }));
  const discard = () => setDraft({});

  const submit = () => {
    const changes = Object.fromEntries(dirty.map((r) => [r.role, draft[r.role]]));
    save.mutate(changes, {
      onSuccess: () => { setDraft({}); setConfirming(false); toast.success('Permissions updated', 'Changes apply to everyone in these roles immediately.'); },
      onError: (e) => { setConfirming(false); toast.error('Could not save permissions', `${e.message} Your edits are still here: review them and try again.`); },
    });
  };

  const labelOf = (id) => catalog.find((p) => p.id === id)?.label ?? id;

  return (
    <>
      <PageHeader
        title="Roles & Permissions"
        description={canEdit ? 'Choose what each role can do. Changes apply to everyone in the role immediately.' : 'What each role can do. Only admins can change this.'}
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">{roles.map((r) => <RoleSummary key={r.role} role={r} />)}</div>

      <Card className={cn(dirty.length > 0 && 'mb-24')}>
        <CardHeader title="Permission matrix" description="Granting an action also grants the access it depends on, such as viewing users before editing them." />
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="text-left text-xs font-medium tracking-wide text-muted uppercase">
                <th scope="col" className="px-4 py-3 sm:px-5">Permission</th>
                {roles.map((r) => <th key={r.role} scope="col" className="w-20 px-2 py-3 text-center sm:w-28">{ROLE_LABELS[r.role]}</th>)}
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.name} className="border-t border-border">
                <tr><th scope="rowgroup" colSpan={roles.length + 1} className="bg-surface-muted px-4 py-2 text-left text-xs font-semibold sm:px-5">{g.name}</th></tr>
                {g.items.map((p) => (
                  <tr key={p.id} className="border-t border-border">
                    <th scope="row" className="px-4 py-3 text-left font-normal sm:px-5">
                      <span className="block font-medium">{p.label}</span>
                      <span className="block text-xs text-muted">{p.description}</span>
                    </th>
                    {roles.map((r) => {
                      const locked = lockReason(p, r);
                      const granted = current(r).includes(p.id);
                      const changed = granted !== r.permissions.includes(p.id);
                      return (
                        <td key={r.role} className={cn('px-2 py-3 text-center', changed && 'bg-brand-soft')}>
                          <Checkbox
                            checked={granted} disabled={!canEdit || !!locked || save.isPending}
                            aria-label={`${ROLE_LABELS[r.role]} can ${p.label.toLowerCase()}`}
                            title={locked ?? undefined} onChange={() => onToggle(r, p.id)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Card>

      {dirty.length > 0 && (
        <div role="region" aria-label="Unsaved changes" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="anim-slide-up pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-2 pl-4 shadow-pop">
            <span className="mr-2 text-sm font-medium" aria-live="polite">{changeCount} unsaved change{changeCount === 1 ? '' : 's'}</span>
            <Button variant="ghost" size="sm" onClick={discard} disabled={save.isPending}>Discard</Button>
            <Button size="sm" onClick={() => setConfirming(true)} disabled={save.isPending}>Review & save</Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirming} onClose={() => setConfirming(false)} loading={save.isPending} tone="primary"
        title="Save permission changes?" confirmLabel="Save changes" onConfirm={submit}
        description={(
          <span className="block space-y-3 text-left">
            <span className="block">This affects {formatNumber(affectedUsers)} users right away, without them signing in again.</span>
            {dirty.map((r) => {
              const d = diff(r.permissions, draft[r.role]);
              return (
                <span key={r.role} className="block">
                  <strong>{ROLE_LABELS[r.role]}</strong>
                  {d.added.length > 0 && <span className="block text-success">+ {d.added.map(labelOf).join(', ')}</span>}
                  {d.removed.length > 0 && <span className="block text-danger">− {d.removed.map(labelOf).join(', ')}</span>}
                </span>
              );
            })}
          </span>
        )}
      />
    </>
  );
}
