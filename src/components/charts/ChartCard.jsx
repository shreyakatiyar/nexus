import { useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { cn } from '@/utils/cn';
import { ChartTable } from './ChartTable';

/**
 * Frame for every chart: title, loading / error / empty states, a chart-or-table toggle,
 * and the "refetch keeps the frame" behaviour (previous render dims instead of flashing).
 * `table` is { columns, rows, caption }; pass the chart as children.
 */
export function ChartCard({
  title, description, summary, legend, table, isLoading, isFetching, error, onRetry, isEmpty,
  height = 280, className, children,
}) {
  const [view, setView] = useState('chart');
  const showTable = view === 'table' && table;

  const toggle = table && !isLoading && !error && !isEmpty && (
    <div role="group" aria-label="View" className="flex rounded-lg border border-border p-0.5">
      {[['chart', BarChart3, 'Chart'], ['table', Table2, 'Table']].map(([value, Icon, label]) => (
        <button
          key={value} type="button" onClick={() => setView(value)} aria-pressed={view === value}
          className={cn('flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors',
            view === value ? 'bg-surface-muted text-fg' : 'text-muted hover:text-fg')}
        >
          <Icon className="size-3.5" aria-hidden /> <span className="hidden sm:inline">{label}</span>
          <span className="sr-only sm:hidden">{label}</span>
        </button>
      ))}
    </div>
  );

  let body;
  if (isLoading) body = <Skeleton style={{ height }} className="w-full" />;
  else if (error) body = <ErrorState error={error} onRetry={onRetry} className="py-8" />;
  else if (isEmpty) body = <EmptyState title="No data for this period" description="Try a wider date range." className="py-8" />;
  else if (showTable) body = <ChartTable {...table} />;
  else body = children;

  return (
    <Card className={className}>
      <CardHeader title={title} description={description} action={toggle || undefined} className="pb-2 sm:pb-2" />
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        {summary && !isLoading && !error && <div className="mb-3">{summary}</div>}
        {legend && !isLoading && !error && !isEmpty && !showTable && <div className="mb-3">{legend}</div>}
        <div className={cn('transition-opacity duration-150', isFetching && !isLoading && 'opacity-60')} aria-busy={isFetching || undefined}>
          {body}
        </div>
      </div>
    </Card>
  );
}
