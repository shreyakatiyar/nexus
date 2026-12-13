import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { ErrorState, Skeleton } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' };

function SortIcon({ dir }) {
  if (dir === 'asc') return <ArrowUp className="size-3.5" aria-hidden />;
  if (dir === 'desc') return <ArrowDown className="size-3.5" aria-hidden />;
  return <ChevronsUpDown className="size-3.5 opacity-40" aria-hidden />;
}

function HeaderCell({ header, table }) {
  const { column } = header;
  const meta = column.columnDef.meta ?? {};
  const dir = column.getIsSorted();
  const content = header.isPlaceholder ? null : <table.FlexRender header={header} />;
  return (
    <th
      scope="col"
      aria-sort={column.getCanSort() ? (ARIA_SORT[dir] ?? 'none') : undefined}
      className={cn('h-11 px-3 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase', meta.align === 'right' && 'text-right', meta.headerClassName)}
    >
      {column.getCanSort() ? (
        <button
          type="button" onClick={column.getToggleSortingHandler()}
          className={cn('-mx-1.5 inline-flex items-center gap-1.5 rounded px-1.5 py-1 uppercase hover:text-fg', dir && 'text-fg')}
        >
          {content} <SortIcon dir={dir} />
        </button>
      ) : content}
    </th>
  );
}

/**
 * Presentational shell for a TanStack table instance. Rows are virtualized (only the rows near
 * the viewport are in the DOM), so large pages stay fast. On narrow screens it switches to
 * `renderCard` rows instead of a horizontally scrolling table.
 *
 * Column def `meta`: { width (px), align, className, headerClassName, label }.
 */
export function DataTable({
  table, isLoading, isFetching, error, onRetry, empty, renderCard, rowHeight = 56, maxHeight = 640, skeletonRows = 8, label,
}) {
  const scrollRef = useRef(null);
  const compact = useMediaQuery('(max-width: 767px)') && !!renderCard;
  const rows = table.getRowModel().rows;
  const columns = table.getVisibleLeafColumns();

  // TanStack Virtual returns unmemoizable functions; this component deliberately opts out of the compiler's memoization.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: compact ? 0 : rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    getItemKey: (i) => rows[i]?.id ?? i,
    overscan: 8,
  });

  if (error && !rows.length) return <ErrorState error={error} onRetry={onRetry} className="py-16" />;

  const dim = isFetching && !isLoading ? 'opacity-60' : '';

  if (compact) {
    if (isLoading) return <div className="divide-y divide-border">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="m-4 h-16" />)}</div>;
    if (!rows.length) return empty;
    return <ul aria-label={label} aria-busy={isFetching || undefined} className={cn('divide-y divide-border transition-opacity', dim)}>{rows.map((row) => <li key={row.id}>{renderCard(row)}</li>)}</ul>;
  }

  const items = virtualizer.getVirtualItems();
  const padTop = items.length ? items[0].start : 0;
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0;
  const minWidth = columns.reduce((sum, c) => sum + (c.columnDef.meta?.width ?? 200), 0);
  const showEmpty = !isLoading && !rows.length;

  return (
    <>
      <div ref={scrollRef} className="overflow-auto" style={{ maxHeight }}>
        <table aria-label={label} aria-busy={isFetching || undefined} aria-rowcount={rows.length} className="w-full table-fixed border-collapse" style={{ minWidth }}>
          <colgroup>
            {columns.map((c) => <col key={c.id} style={{ width: c.columnDef.meta?.width }} />)}
          </colgroup>
          <thead className="sticky top-0 z-10 bg-surface-muted shadow-[0_1px_0_var(--border)]">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>{group.headers.map((h) => <HeaderCell key={h.id} header={h} table={table} />)}</tr>
            ))}
          </thead>
          <tbody className={cn('transition-opacity', dim)}>
            {isLoading && Array.from({ length: skeletonRows }, (_, i) => (
              <tr key={i} style={{ height: rowHeight }} className="border-b border-border">
                {columns.map((c) => <td key={c.id} className="px-3"><Skeleton className="h-4 w-4/5" /></td>)}
              </tr>
            ))}
            {padTop > 0 && <tr aria-hidden><td colSpan={columns.length} style={{ height: padTop, padding: 0 }} /></tr>}
            {!isLoading && items.map((v) => {
              const row = rows[v.index];
              return (
                <tr
                  key={row.id} data-index={v.index} aria-selected={row.getIsSelected()} style={{ height: rowHeight }}
                  className={cn('border-b border-border transition-colors hover:bg-surface-muted/60', row.getIsSelected() && 'bg-brand-soft/60 hover:bg-brand-soft')}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta ?? {};
                    return (
                      <td key={cell.id} className={cn('overflow-hidden px-3 text-sm text-ellipsis whitespace-nowrap', meta.align === 'right' && 'text-right', meta.className)}>
                        <table.FlexRender cell={cell} />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {padBottom > 0 && <tr aria-hidden><td colSpan={columns.length} style={{ height: padBottom, padding: 0 }} /></tr>}
          </tbody>
        </table>
      </div>
      {showEmpty && empty}
    </>
  );
}
