import { cn } from '@/utils/cn';

/** Legend for 2+ series. The swatch mirrors the mark: a line key for lines, a square for bars. */
export function ChartLegend({ series, shape = 'line', className }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5', className)}>
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-2 text-xs text-muted">
          <span
            aria-hidden
            className={shape === 'line' ? 'h-0.5 w-4 rounded-full' : 'size-2.5 rounded-sm'}
            style={{ background: s.color }}
          />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
