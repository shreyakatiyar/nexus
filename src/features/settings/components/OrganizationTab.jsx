import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardBody, CardHeader, ErrorState, FormField, Input, Select, Skeleton } from '@/components/ui';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/utils/format';
import { TIMEZONES } from '../constants';
import { useOrg, useUpdateOrg } from '../hooks';
import { orgSchema } from '../schemas';
import { FormActions, FormBanner } from './forms';
import { applyServerErrors, useResetOnData } from './formHelpers';

const toForm = (o) => ({ name: o.name, website: o.website, billingEmail: o.billingEmail, timezone: o.timezone, defaultRole: o.defaultRole });

export function OrganizationTab() {
  const canEdit = usePermission(P.ORG_UPDATE);
  const { data, isLoading, error, refetch } = useOrg();
  const update = useUpdateOrg();
  const { register, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(orgSchema), defaultValues: { name: '', website: '', billingEmail: '', timezone: 'UTC', defaultRole: 'viewer' },
  });
  useResetOnData(reset, data, toForm);

  if (isLoading) return <Card><CardBody className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</CardBody></Card>;
  if (error) return <Card><ErrorState error={error} onRetry={refetch} /></Card>;

  const submit = handleSubmit((values) => update.mutate(values, {
    onSuccess: (o) => { reset(toForm(o)); toast.success('Organization saved'); },
    onError: (e) => applyServerErrors(e, setError),
  }));
  const ro = !canEdit;

  return (
    <Card>
      <CardHeader title="Organization" description={canEdit ? `Last updated ${formatDateTime(data.updatedAt)}.` : 'You can view these settings. Only admins can change them.'} />
      <form onSubmit={submit} noValidate className="space-y-4 border-t border-border p-4 sm:p-5" aria-label="Organization">
        <FormBanner error={update.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Organization name" required error={errors.name?.message}>{(p) => <Input disabled={ro} {...p} {...register('name')} />}</FormField>
          <FormField label="Website" error={errors.website?.message}>{(p) => <Input type="url" inputMode="url" placeholder="https://" disabled={ro} {...p} {...register('website')} />}</FormField>
          <FormField label="Billing email" required error={errors.billingEmail?.message} hint="Invoices are sent here.">{(p) => <Input type="email" disabled={ro} {...p} {...register('billingEmail')} />}</FormField>
          <FormField label="Timezone" error={errors.timezone?.message}>
            {(p) => <Select disabled={ro} {...p} {...register('timezone')}>{TIMEZONES.map((z) => <option key={z} value={z}>{z.replace('_', ' ')}</option>)}</Select>}
          </FormField>
        </div>
        <FormField label="Default role for new users" error={errors.defaultRole?.message} hint="Suggested when inviting someone. You can still pick another role.">
          {(p) => <Select disabled={ro} {...p} {...register('defaultRole')}><option value="viewer">Viewer</option><option value="manager">Manager</option></Select>}
        </FormField>
        {canEdit && <FormActions isDirty={isDirty} isPending={update.isPending} onReset={() => { reset(toForm(data)); update.reset(); }} />}
      </form>
    </Card>
  );
}
