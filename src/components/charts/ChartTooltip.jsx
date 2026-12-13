/**
 * Recharts tooltip content: one readout listing every series at the hovered X.
 * Values lead (strong), series names follow (secondary). Labels are rendered as React
 * text nodes, never as HTML, because series names come from data.
 */
export function ChartTooltip({ active, payload, label, series, labelFormatter, valueFormatter }) {
  if (!active || !payload?.length) return null;
  const byKey = Object.fromEntries(series.map((s) => [s.key, s]));
  return (
    <div className="min-w-40 rounded-lg border border-border bg-surface px-3 py-2.5 shadow-pop">
      <p className="mb-1.5 text-xs font-medium text-muted">
        {labelFormatter ? labelFormatter(label) : label}
        {payload[0].payload?.partial && <span className="font-normal"> · partial period</span>}
      </p>
      <ul className="space-y-1">
        {payload.map((p) => {
          const s = byKey[p.dataKey];
          if (!s) return null;
          return (
            <li key={p.dataKey} className="flex items-center gap-2 text-sm">
              <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="font-semibold tabular-nums">{valueFormatter(p.value)}</span>
              <span className="text-xs text-muted">{s.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
