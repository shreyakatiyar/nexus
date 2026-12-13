const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('en-US');
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export const formatCurrency = (n) => currency.format(n ?? 0);
export const formatCompact = (n) => compact.format(n ?? 0);
export const formatNumber = (n) => number.format(n ?? 0);
export const formatPercent = (ratio) => percent.format(ratio ?? 0);
export const formatDate = (d) => (d ? dateFmt.format(new Date(d)) : '—');
export const formatDateTime = (d) => (d ? dateTimeFmt.format(new Date(d)) : '—');

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS = [
  ['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60],
];
export function formatRelative(d) {
  const diff = (new Date(d).getTime() - Date.now()) / 1000;
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  }
  return 'just now';
}

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

const compactCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
export const formatCompactCurrency = (n) => compactCurrency.format(n ?? 0);

/** Signed percent for deltas, e.g. +3.8% / -1.2%. Takes a ratio (0.038). */
export const formatDelta = (ratio) => `${ratio > 0 ? '+' : ''}${(ratio * 100).toFixed(1)}%`;

// API dates are plain YYYY-MM-DD in UTC; format them in UTC so they never shift a day.
const utc = (opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...opts });
const tick = { day: utc({ month: 'short', day: 'numeric' }), month: utc({ month: 'short', year: '2-digit' }) };
const full = {
  day: utc({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
  week: utc({ month: 'short', day: 'numeric', year: 'numeric' }),
  month: utc({ month: 'long', year: 'numeric' }),
};
const asDate = (s) => new Date(`${s}T00:00:00Z`);

/** Short label for chart axes. */
export const formatTickDate = (s, granularity) =>
  (granularity === 'month' ? tick.month : tick.day).format(asDate(s));

/** Long label for tooltips and tables. */
export const formatChartDate = (s, granularity = 'day') => {
  const text = full[granularity].format(asDate(s));
  return granularity === 'week' ? `Week of ${text}` : text;
};

/** Axis numbers: full under 10,000 (2,800), compact beyond (12K). */
export const formatAxisNumber = (n) => (Math.abs(n) >= 10000 ? compact.format(n) : number.format(n));

/** 'YYYY-MM-DD' (UTC) -> 'Mar 1, 2026'. */
export const formatDay = (s) => utc({ month: 'short', day: 'numeric', year: 'numeric' }).format(asDate(s));
