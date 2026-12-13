import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Button, Drawer, FormField, Input, Select } from '@/components/ui';
import { DEPARTMENTS, ROLE_OPTIONS, USER_STATUSES } from '@/constants/users';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { toast } from '@/lib/toast';
import { useOrg } from '@/features/settings/hooks';
import { useCreateUser, useUpdateUser } from '../hooks';
import { userSchema } from '../schemas';

const CREATE_DEFAULTS = { name: '', email: '', role: 'viewer', department: 'Engineering', status: 'invited' };

/** Create (no `user`) or edit (`user`) form in a side drawer. */
export function UserFormDrawer({ open, user, onClose }) {
  const editing = !!user;
  const canAssignRole = usePermission(P.USERS_ASSIGN_ROLE);
  // The organization's default role pre-fills the role when inviting (only for people who may assign roles).
  const canReadOrg = usePermission(P.ORG_READ);
  const { data: org } = useOrg(canAssignRole && canReadOrg);
  const defaultRole = canAssignRole && org?.defaultRole ? org.defaultRole : 'viewer';
  const create = useCreateUser();
  const update = useUpdateUser();
  const mutation = editing ? update : create;

  const { register, handleSubmit, reset, setError, formState: { errors, dirtyFields, isDirty } } = useForm({
    resolver: zodResolver(userSchema),
    defaultValues: CREATE_DEFAULTS,
  });

  // Reset whenever the drawer opens or switches user.
  useEffect(() => {
    if (!open) return;
    mutation.reset();
    reset(user ? { name: user.name, email: user.email, role: user.role, department: user.department, status: user.status } : { ...CREATE_DEFAULTS, role: defaultRole });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id, reset, defaultRole]);

  const onError = (err) => Object.entries(err.fields ?? {}).forEach(([name, message]) => setError(name, { message }));

  const submit = handleSubmit((values) => {
    if (editing) {
      // Send only what changed so an untouched role field can never be rejected.
      const patch = Object.fromEntries(Object.keys(dirtyFields).map((k) => [k, values[k]]));
      update.mutate({ id: user.id, patch }, {
        onSuccess: () => { toast.success('User updated', values.name); onClose(); }, onError,
      });
    } else {
      create.mutate(values, {
        onSuccess: () => { toast.success('User created', `${values.name} was added as ${values.status}.`); onClose(); }, onError,
      });
    }
  });

  const roleLocked = !canAssignRole || user?.protected;
  const formError = mutation.error && !mutation.error.fields ? mutation.error.message : null;
  const roles = canAssignRole ? ROLE_OPTIONS : ROLE_OPTIONS.filter((r) => r.value === (user?.role ?? 'viewer'));
  const statuses = editing ? USER_STATUSES : USER_STATUSES.filter((s) => s.value !== 'suspended');

  return (
    <Drawer
      open={open} onClose={onClose}
      title={editing ? 'Edit user' : 'Add user'}
      description={editing ? user.email : 'New users start as invited and can sign in once they accept.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
          <Button type="submit" form="user-form" loading={mutation.isPending} disabled={editing && !isDirty}>
            {editing ? 'Save changes' : 'Create user'}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
          </div>
        )}
        <FormField label="Full name" required error={errors.name?.message}>
          {(p) => <Input autoComplete="off" data-autofocus {...p} {...register('name')} />}
        </FormField>
        <FormField label="Email" required error={errors.email?.message}>
          {(p) => <Input type="email" autoComplete="off" inputMode="email" {...p} {...register('email')} />}
        </FormField>
        <FormField
          label="Role" error={errors.role?.message}
          hint={user?.protected ? 'Demo accounts keep their role.' : !canAssignRole ? 'Only admins can assign other roles.' : ROLE_OPTIONS.find((r) => r.value === (user?.role ?? 'viewer'))?.description}
        >
          {(p) => <Select disabled={roleLocked} {...p} {...register('role')}>{roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>}
        </FormField>
        <FormField label="Department" error={errors.department?.message}>
          {(p) => <Select {...p} {...register('department')}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select>}
        </FormField>
        <FormField label="Status" error={errors.status?.message} hint={user?.protected ? 'Demo accounts cannot be suspended.' : undefined}>
          {(p) => <Select disabled={user?.protected} {...p} {...register('status')}>{statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>}
        </FormField>
      </form>
    </Drawer>
  );
}
