import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Accessible overlay: portal, scroll lock, Esc to close, focus trap and restore.
 * variant "dialog" is centered; "drawer" slides from the right (full width on phones);
 * "drawer-left" is used for the mobile navigation.
 */
export function Overlay({ open, onClose, variant = 'dialog', label, className, children }) {
  const panel = useRef(null);
  // Callers often pass an inline onClose. Keep it in a ref so a parent re-render does not
  // re-run the effect below (which would steal focus back to the first field mid-typing).
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const el = panel.current;
    (el?.querySelector('[data-autofocus]') || el?.querySelector(FOCUSABLE) || el)?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCloseRef.current(); return; }
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const layout = {
    dialog: 'items-end sm:items-center justify-center p-0 sm:p-4',
    drawer: 'justify-end',
    'drawer-left': 'justify-start',
  }[variant];
  const panelStyle = {
    dialog: 'anim-slide-up w-full max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[90dvh]',
    drawer: 'anim-drawer-right h-dvh w-full sm:max-w-md',
    'drawer-left': 'anim-drawer-left h-dvh w-72 max-w-[85vw]',
  }[variant];

  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex', layout)}>
      <div className="anim-fade absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn('relative flex flex-col bg-surface shadow-pop outline-none', panelStyle, className)}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Modal({ open, onClose, title, description, footer, variant = 'dialog', className, children }) {
  return (
    <Overlay open={open} onClose={onClose} variant={variant} label={title} className={className}>
      <div className="flex items-start justify-between gap-4 border-b border-border p-4 sm:p-5">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X className="size-5" /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
      {footer && <div className="pb-safe flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:justify-end sm:p-5">{footer}</div>}
    </Overlay>
  );
}

/** Side panel for create/edit forms. */
export const Drawer = (props) => <Modal {...props} variant="drawer" />;
