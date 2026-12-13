/**
 * Minimal trend line for stat tiles. Decorative: the value and delta carry the meaning,
 * so it is hidden from assistive tech. The current period gets an end dot.
 */
export function Sparkline({ values, className = 'h-8 w-24' }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 4 + (1 - (v - min) / span) * 24]);
  const last = pts[pts.length - 1];
  return (
    <div className={`relative ${className}`} aria-hidden>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="size-full overflow-visible">
        <polyline
          points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--muted)" strokeOpacity="0.55"
          strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--series-1)] ring-2 ring-surface"
        style={{ left: `${last[0]}%`, top: `${(last[1] / 32) * 100}%` }}
      />
    </div>
  );
}
