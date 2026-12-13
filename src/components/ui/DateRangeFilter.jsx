import { useState } from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import { Button } from './Button';
import { Dropdown } from './Dropdown';
import { Input } from './Field';
import { PRESETS, describeRange, todayISO, validateRange } from '@/lib/dateRange';

/**
 * Presets as rows (selection marked with a check), custom range behind a hairline.
 * `range` is { preset, from, to } from useDateRange.
 */
export function DateRangeFilter({ range, onPreset, onCustom }) {
  return (
    <Dropdown
      align="left"
      className="w-72"
      trigger={(p) => (
        <Button variant="secondary" {...p}>
          <Calendar className="size-4 text-muted" aria-hidden />
          <span>{describeRange(range)}</span>
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </Button>
      )}
    >
      {(close) => (
        <>
          {PRESETS.map((p) => (
            <button
              key={p.value} role="menuitemradio" aria-checked={range.preset === p.value}
              onClick={() => { onPreset(p.value); close(); }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-muted"
            >
              {p.label}
              {range.preset === p.value && <Check className="size-4 stroke-[3]" aria-hidden />}
            </button>
          ))}
          <CustomRange range={range} onApply={(f, t) => { onCustom(f, t); close(); }} />
        </>
      )}
    </Dropdown>
  );
}

function CustomRange({ range, onApply }) {
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const error = validateRange(from, to);
  return (
    <div className="mt-1 space-y-2 border-t border-border p-3">
      <p className="text-xs font-medium text-muted">Custom range</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs text-muted">From
          <Input type="date" value={from} max={todayISO()} onChange={(e) => setFrom(e.target.value)} className="h-9 px-2" />
        </label>
        <label className="space-y-1 text-xs text-muted">To
          <Input type="date" value={to} max={todayISO()} onChange={(e) => setTo(e.target.value)} className="h-9 px-2" />
        </label>
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <Button size="sm" className="w-full" disabled={!!error} onClick={() => onApply(from, to)}>Apply range</Button>
    </div>
  );
}
