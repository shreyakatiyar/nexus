import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Card, CardHeader, FormField, Input } from '@/components/ui';
import { selectUser } from '@/features/auth/auth.slice';
import { toast } from '@/lib/toast';
import { useChangePassword } from '../hooks';
import { passwordSchema } from '../schemas';
import { FormActions, FormBanner } from './forms';
import { applyServerErrors } from './formHelpers';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

export function SecurityTab() {
  const user = useSelector(selectUser);
  const change = useChangePassword();
  const { register, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(passwordSchema), defaultValues: EMPTY });

  if (user?.protected) {
    return (
      <Card>
        <CardHeader title="Password" />
        <div className="flex items-start gap-3 border-t border-border p-4 text-sm sm:p-5">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-info" aria-hidden />
          <p className="text-muted">This is a shared demo account, so its password cannot be changed. On a real account you would set a new password here.</p>
        </div>
      </Card>
    );
  }

  const submit = handleSubmit(({ currentPassword, newPassword }) => change.mutate({ currentPassword, newPassword }, {
    onSuccess: () => { reset(EMPTY); toast.success('Password changed', 'Use your new password next time you sign in.'); },
    onError: (e) => applyServerErrors(e, setError),
  }));

  return (
    <Card>
      <CardHeader title="Password" description="Use at least 10 characters." />
      <form onSubmit={submit} noValidate className="max-w-lg space-y-4 border-t border-border p-4 sm:p-5" aria-label="Change password">
        <FormBanner error={change.error} />
        <FormField label="Current password" required error={errors.currentPassword?.message}>{(p) => <Input type="password" autoComplete="current-password" {...p} {...register('currentPassword')} />}</FormField>
        <FormField label="New password" required error={errors.newPassword?.message}>{(p) => <Input type="password" autoComplete="new-password" {...p} {...register('newPassword')} />}</FormField>
        <FormField label="Confirm new password" required error={errors.confirmPassword?.message}>{(p) => <Input type="password" autoComplete="new-password" {...p} {...register('confirmPassword')} />}</FormField>
        <FormActions isDirty={isDirty} isPending={change.isPending} submitLabel="Change password" onReset={() => { reset(EMPTY); change.reset(); }} />
      </form>
    </Card>
  );
}
