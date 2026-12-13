import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Card } from './Card';
import { Skeleton } from './Skeleton';
import { Sparkline } from '@/components/charts/Sparkline';
import { formatDelta } from '@/utils/format';
import { cn } from '@/utils/cn';

function Delta({ value, label, note }) {
  if (value === null || value === undefined) return <span className="text-xs text-muted">{note ?? 'No prior period'}</span>;
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  // Direction is always shown by icon and sign, never colour alone.
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-xs">
      <span className={cn('inline-flex items-center gap-0.5 font-medium', value > 0 ? 'text-success' : value < 0 ? 'text-danger' : 'text-muted')}>
        <Icon className="size-3.5" aria-hidden /> {formatDelta(value)}
      </span>
      <span className="text-muted">{label}</span>
    </span>
  );
}

/** KPI tile: label, value, optional delta vs a named period, optional trend. */
export function StatCard({ label, value, delta, deltaLabel = 'vs previous period', note, sparkline, icon: Icon, loading, className }) {
  if (loading) {
    return (
      <Card className={cn('space-y-3 p-4 sm:p-5', className)} aria-busy>
        <Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-36" />
      </Card>
    );
  }
  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        {Icon && <Icon className="size-4 text-muted" aria-hidden />}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="min-w-0 truncate text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
        <Sparkline values={sparkline} />
      </div>
      <div className="mt-2"><Delta value={delta} label={deltaLabel} note={note} /></div>
    </Card>
  );
}
