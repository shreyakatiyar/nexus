import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui';

export function FormBanner({ error }) {
  if (!error || error.fields) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error.message}
    </div>
  );
}

export function FormActions({ isDirty, isPending, onReset, submitLabel = 'Save changes', disabled }) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
      <Button variant="ghost" onClick={onReset} disabled={!isDirty || isPending}>Reset</Button>
      <Button type="submit" loading={isPending} disabled={!isDirty || disabled}>{submitLabel}</Button>
    </div>
  );
}
