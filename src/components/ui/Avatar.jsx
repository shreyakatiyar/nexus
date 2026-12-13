import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

const sizes = { sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-12 text-base', xl: 'size-16 text-xl' };

export function Avatar({ name, src, size = 'md', className }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft font-semibold text-brand', sizes[size], className)}
      aria-hidden={!name}
      title={name}
    >
      {src ? <img src={src} alt={name} className="size-full object-cover" /> : initials(name) || '?'}
    </span>
  );
}
