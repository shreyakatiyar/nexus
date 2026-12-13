import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Badge, Card, CardBody, CardHeader, ErrorState, FormField, Input, Select, Skeleton, Textarea } from '@/components/ui';
import { ROLE_LABELS } from '@/constants/roles';
import { ROLE_TONES } from '@/constants/users';
import { toast } from '@/lib/toast';
import { TIMEZONES } from '../constants';
import { useProfile, useUpdateProfile } from '../hooks';
import { profileSchema } from '../schemas';
import { FormActions, FormBanner } from './forms';
import { applyServerErrors, useResetOnData } from './formHelpers';

const toForm = (p) => ({ name: p.name, title: p.title ?? '', bio: p.bio ?? '', timezone: p.timezone || 'UTC' });

export function ProfileTab() {
  const { data, isLoading, error, refetch } = useProfile();
  const update = useUpdateProfile();
  const { register, handleSubmit, reset, setError, control, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(profileSchema), defaultValues: { name: '', title: '', bio: '', timezone: 'UTC' },
  });
  useResetOnData(reset, data, toForm);
  const bioLength = useWatch({ control, name: 'bio' })?.length ?? 0;

  if (isLoading) return <Card><CardBody className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</CardBody></Card>;
  if (error) return <Card><ErrorState error={error} onRetry={refetch} /></Card>;

  const submit = handleSubmit((values) => update.mutate(values, {
    onSuccess: (p) => { reset(toForm(p)); toast.success('Profile saved'); },
    onError: (e) => applyServerErrors(e, setError),
  }));

  return (
    <Card>
      <CardHeader title="Profile" description="How you appear to your team." />
      <form onSubmit={submit} noValidate className="space-y-4 border-t border-border p-4 sm:p-5" aria-label="Profile">
        <FormBanner error={update.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name" required error={errors.name?.message}>{(p) => <Input autoComplete="name" {...p} {...register('name')} />}</FormField>
          <FormField label="Job title" error={errors.title?.message}>{(p) => <Input autoComplete="organization-title" {...p} {...register('title')} />}</FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Email" hint="Your email is your sign-in and cannot be changed here.">{(p) => <Input {...p} value={data.email} readOnly disabled />}</FormField>
          <FormField label="Role" hint="Set by an administrator.">
            {() => <div className="flex h-10 items-center"><Badge tone={ROLE_TONES[data.role]}>{ROLE_LABELS[data.role]}</Badge></div>}
          </FormField>
        </div>
        <FormField label="Timezone" error={errors.timezone?.message}>
          {(p) => <Select {...p} {...register('timezone')}>{TIMEZONES.map((z) => <option key={z} value={z}>{z.replace('_', ' ')}</option>)}</Select>}
        </FormField>
        <FormField label="Bio" error={errors.bio?.message} hint={`${bioLength}/280`}>{(p) => <Textarea rows={3} {...p} {...register('bio')} />}</FormField>
        <FormActions isDirty={isDirty} isPending={update.isPending} onReset={() => { reset(toForm(data)); update.reset(); }} />
      </form>
    </Card>
  );
}
