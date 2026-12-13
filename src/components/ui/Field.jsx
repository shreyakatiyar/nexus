import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

const control =
  'w-full rounded-lg border border-border bg-surface px-3 text-sm text-fg placeholder:text-muted/70 ' +
  'transition-colors hover:border-muted/50 focus-visible:border-brand focus-visible:outline-2 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60 aria-[invalid=true]:border-danger';

/**
 * Labels a control and wires up hint/error text for accessibility.
 * Children is a render function receiving the props to spread on the control.
 */
export function FormField({ label, error, hint, required, className, children }) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium">
          {label}{required && <span className="text-danger" aria-hidden> *</span>}
        </label>
      )}
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy, required })}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ref, icon: Icon, ...props }) {
  if (!Icon) return <input ref={ref} className={cn(control, 'h-10', className)} {...props} />;
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input ref={ref} className={cn(control, 'h-10 pl-9', className)} {...props} />
    </div>
  );
}

export function Textarea({ className, ref, ...props }) {
  return <textarea ref={ref} rows={4} className={cn(control, 'py-2', className)} {...props} />;
}

export function Select({ className, ref, children, ...props }) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, 'h-10 appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}
