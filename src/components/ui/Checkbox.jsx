import { useEffect, useRef } from 'react';
import { cn } from '@/utils/cn';

/** Checkbox with optional indeterminate state (used for table "select all"). */
export function Checkbox({ indeterminate = false, className, ref, ...props }) {
  const inner = useRef(null);
  useEffect(() => {
    if (inner.current) inner.current.indeterminate = indeterminate && !props.checked;
  }, [indeterminate, props.checked]);

  // The wrapper gives the 16px box a 24px click target (WCAG 2.2 target size) without enlarging the box.
  // A click on the padding forwards to the input; preventDefault stops an enclosing <label> from also toggling it.
  const forward = (e) => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    if (!inner.current?.disabled) inner.current?.click();
  };
  return (
    <span onClick={forward} className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        ref={(el) => {
          inner.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) ref.current = el;
        }}
        className={cn(
          'size-4 shrink-0 cursor-pointer rounded border-border accent-[var(--brand)]',
          'disabled:cursor-not-allowed disabled:opacity-50', className,
        )}
        {...props}
      />
    </span>
  );
}
