import { cn } from '@/utils/cn';

export function Skeleton({ className, style }) {
  return (
    <div
      aria-hidden
      style={style}
      className={cn('relative overflow-hidden rounded-md bg-surface-muted', className)}
    >
      <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-fg/5 to-transparent [animation:shimmer_1.4s_infinite]" />
    </div>
  );
}
