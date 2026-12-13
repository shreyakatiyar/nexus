import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Select } from '@/components/ui';
import { formatNumber } from '@/utils/format';
import { cn } from '@/utils/cn';

// 1 … 4 5 [6] 7 8 … 20: always first, last and a window around the current page.
function pageItems(page, totalPages) {
  const keep = new Set([1, totalPages, page - 1, page, page + 1]);
  const out = [];
  let prev = 0;
  for (const p of [...keep].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b)) {
    if (p - prev > 1) out.push(`gap-${p}`);
    out.push(p);
    prev = p;
  }
  return out;
}

export function Pagination({ page, pageSize, total, totalPages, onPage, onPageSize, pageSizes, disabled }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-col gap-3 border-t border-border p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <p className="text-sm text-muted" aria-live="polite">
        {total === 0 ? 'No results' : <>Showing <b className="font-medium text-fg">{formatNumber(from)}–{formatNumber(to)}</b> of <b className="font-medium text-fg">{formatNumber(total)}</b></>}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <label className="flex items-center gap-2 text-sm text-muted">
          <span className="hidden sm:inline">Rows</span>
          <Select aria-label="Rows per page" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="h-9 w-20">
            {pageSizes.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </label>
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <Button variant="secondary" size="icon" aria-label="Previous page" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="size-4" /></Button>
          <span className="px-2 text-sm text-muted sm:hidden">Page {page} of {Math.max(totalPages, 1)}</span>
          <div className="hidden items-center gap-1 sm:flex">
            {pageItems(page, Math.max(totalPages, 1)).map((it) => typeof it === 'string'
              ? <span key={it} className="px-1 text-muted" aria-hidden>…</span>
              : (
                <button
                  key={it} type="button" disabled={disabled} onClick={() => onPage(it)} aria-current={it === page ? 'page' : undefined}
                  className={cn('h-9 min-w-9 rounded-lg px-2 text-sm font-medium transition-colors', it === page ? 'bg-brand text-brand-fg' : 'text-muted hover:bg-surface-muted hover:text-fg')}
                >{it}</button>
              ))}
          </div>
          <Button variant="secondary" size="icon" aria-label="Next page" disabled={disabled || page >= totalPages} onClick={() => onPage(page + 1)}><ChevronRight className="size-4" /></Button>
        </nav>
      </div>
    </div>
  );
}
