import { X } from 'lucide-react';
import { Button } from '@/components/ui';

/** Floating bar shown while rows are selected. Children are the available actions. */
export function BulkActionBar({ count, onClear, children }) {
  if (!count) return null;
  return (
    <div role="region" aria-label="Bulk actions" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="anim-slide-up pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-2 pl-4 shadow-pop">
        <span className="mr-1 text-sm font-medium" aria-live="polite">{count} selected</span>
        {children}
        <Button variant="ghost" size="icon" onClick={onClear} aria-label="Clear selection"><X className="size-4" /></Button>
      </div>
    </div>
  );
}
