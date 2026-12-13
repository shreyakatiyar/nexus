import { usageLevel } from '@/lib/usage';
import { cn } from '@/utils/cn';

const bar = { ok: 'bg-brand', near: 'bg-warning', over: 'bg-danger', unlimited: 'bg-brand' };
const text = { ok: 'text-muted', near: 'text-warning', over: 'text-danger', unlimited: 'text-muted' };

/** Usage against a limit (0 = unlimited). Shows a status word as well as a colour. */
export function Meter({ label, used, limit, format = (n) => String(n), unit = '' }) {
  const { ratio, level, label: status } = usageLevel(used, limit);
  const pct = ratio === null ? 100 : Math.min(100, Math.round(ratio * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className={cn('text-xs font-medium', text[level])}>{status}</span>
      </div>
      <div
        role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit || used} aria-valuenow={used}
        aria-valuetext={`${format(used)}${unit} of ${limit ? format(limit) + unit : 'unlimited'}`}
        className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted"
      >
        <div className={cn('h-full rounded-full transition-[width]', bar[level], level === 'unlimited' && 'opacity-30')} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted tabular-nums">
        {format(used)}{unit} of {limit ? `${format(limit)}${unit}` : 'unlimited'}{ratio !== null && ` · ${pct}%`}
      </p>
    </div>
  );
}
