import { memo, useMemo } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ticksFor } from '@/lib/chartScale';
import { ChartTooltip } from './ChartTooltip';

const TICK = { fill: 'var(--muted)', fontSize: 12 };
const GRID = 'var(--border)';
// A dot that stays legible where it crosses a line: series colour with a 2px surface ring.
const activeDot = (color) => ({ r: 5, fill: color, stroke: 'var(--surface)', strokeWidth: 2 });

/**
 * Time-series chart with one shared look. variant:
 *  - "area": single series, line with a ~10% wash
 *  - "line": one or more lines
 *  - "bar":  grouped columns (<=24px thick, rounded data end)
 * Hover shows a snapped crosshair and a single tooltip listing every series.
 */
function TrendChartBase({
  data: rawData, series, variant = 'line', granularity = 'day', height = 280, zeroBased = true, flow = true,
  xFormatter, labelFormatter, valueFormatter, tickFormatter,
}) {
  // A week or month that is only partly inside the date range sums fewer days, so plotting it
  // as a full value draws a fake dip. For flow metrics (revenue, signups) lines leave those
  // periods out and bars draw them lighter; stock metrics (total users) are unaffected.
  const hasPartial = flow && rawData.some((d) => d.partial);
  const data = useMemo(() => {
    if (!hasPartial || variant === 'bar') return rawData;
    const complete = rawData.filter((d) => !d.partial);
    return complete.length >= 2 ? complete : rawData;
  }, [rawData, hasPartial, variant]);
  const ticks = useMemo(() => ticksFor(data, series.map((s) => s.key), zeroBased), [data, series, zeroBased]);
  const margin = { top: 8, right: 8, bottom: 0, left: 0 };
  const common = { data, margin };
  const axes = (
    <>
      <CartesianGrid stroke={GRID} vertical={false} />
      <XAxis
        dataKey="date" tick={TICK} tickLine={false} axisLine={{ stroke: GRID }} tickMargin={8}
        minTickGap={28} interval="preserveStartEnd" tickFormatter={(v) => xFormatter(v, granularity)}
      />
      <YAxis
        tick={TICK} tickLine={false} axisLine={false} width={52} tickMargin={4}
        tickFormatter={tickFormatter ?? valueFormatter}
        ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]} allowDecimals={false}
      />
      <Tooltip
        isAnimationActive={false}
        cursor={variant === 'bar' ? { fill: 'var(--surface-muted)', opacity: 0.7 } : { stroke: 'var(--muted)', strokeWidth: 1 }}
        content={<ChartTooltip series={series} valueFormatter={valueFormatter} labelFormatter={(l) => labelFormatter(l, granularity)} />}
      />
    </>
  );

  let chart;
  if (variant === 'bar') {
    chart = (
      <BarChart {...common} barCategoryGap="20%" barGap={2}>
        {axes}
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} fill={s.color} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {hasPartial && data.map((d) => <Cell key={d.date} fill={s.color} fillOpacity={d.partial ? 0.4 : 1} />)}
          </Bar>
        ))}
      </BarChart>
    );
  } else if (variant === 'area') {
    const s = series[0];
    chart = (
      <AreaChart {...common}>
        {axes}
        <Area
          type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} fill={s.color} fillOpacity={0.1}
          activeDot={activeDot(s.color)} dot={false} isAnimationActive={false}
        />
      </AreaChart>
    );
  } else {
    chart = (
      <LineChart {...common}>
        {axes}
        {series.map((s) => (
          <Line
            key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} strokeLinecap="round"
            dot={false} activeDot={activeDot(s.color)} isAnimationActive={false}
          />
        ))}
      </LineChart>
    );
  }

  const unit = granularity === 'month' ? 'month' : 'week';
  return (
    <>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>{chart}</ResponsiveContainer>
      </div>
      {hasPartial && (
        <p className="mt-2 text-xs text-muted">
          {variant === 'bar'
            ? `Lighter bars cover only part of a ${unit}.`
            : `The first and last ${unit}s cover only part of the range and are left out of the line; the table and totals include them.`}
        </p>
      )}
    </>
  );
}

// Memoised: parent re-renders (e.g. toggling the table view) should not redraw the SVG.
export const TrendChart = memo(TrendChartBase);
