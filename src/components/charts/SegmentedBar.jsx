import { useState } from 'react';

/**
 * One whole split into parts (e.g. plan mix). Widths are proportional; a zero part draws
 * nothing. 28px tall blocks with a 2px surface gap. A block only prints its share when it is
 * wide enough; every part's name, amount and share are in the legend rows below.
 * `parts`: [{ key, label, value, color }]; `format` renders the amount.
 */
export function SegmentedBar({ parts, format, label }) {
  const [hover, setHover] = useState(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return null;
  const pct = (v) => (v / total) * 100;

  return (
    <div>
      <div role="img" aria-label={label} className="flex h-7 gap-0.5 overflow-hidden rounded-lg">
        {parts.filter((p) => p.value > 0).map((p) => (
          <div
            key={p.key}
            onPointerEnter={() => setHover(p.key)} onPointerLeave={() => setHover(null)}
            className="flex min-w-0 items-center rounded px-2 text-xs font-semibold text-white transition-opacity"
            style={{ width: `${pct(p.value)}%`, background: p.color, opacity: hover && hover !== p.key ? 0.55 : 1 }}
            title={`${p.label}: ${format(p.value)} (${pct(p.value).toFixed(0)}%)`}
          >
            {pct(p.value) >= 14 && `${pct(p.value).toFixed(0)}%`}
          </div>
        ))}
      </div>
      <ul className="mt-4 divide-y divide-border">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-3 py-2 text-sm" onPointerEnter={() => setHover(p.key)} onPointerLeave={() => setHover(null)}>
            <span className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: p.color }} /> {p.label}
            </span>
            <span className="flex items-baseline gap-3">
              <span className="font-semibold tabular-nums">{format(p.value)}</span>
              <span className="w-10 text-right text-xs text-muted tabular-nums">{pct(p.value).toFixed(0)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
