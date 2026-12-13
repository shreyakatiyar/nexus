import { formatDay } from '@/utils/format';

// Date ranges are YYYY-MM-DD strings in UTC, matching the API.
export const MAX_RANGE_DAYS = 400;

export const PRESETS = [
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
  { value: '12m', label: 'Last 12 months', days: 365 },
];

const DAY = 86_400_000;
const iso = (d) => d.toISOString().slice(0, 10);
const parse = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? '') ? new Date(`${s}T00:00:00Z`) : null);

export const todayISO = () => iso(new Date());

export function daysBetween(from, to) {
  return Math.round((parse(to) - parse(from)) / DAY) + 1;
}

/** Returns an error message for an invalid custom range, otherwise null. */
export function validateRange(from, to) {
  if (!parse(from) || !parse(to)) return 'Enter both dates.';
  if (from > to) return 'Start date must be before the end date.';
  if (to > todayISO()) return 'End date cannot be in the future.';
  if (daysBetween(from, to) > MAX_RANGE_DAYS) return `Range cannot exceed ${MAX_RANGE_DAYS} days.`;
  return null;
}

/** Resolve a preset id, or a custom from/to pair, into concrete dates. */
export function resolveRange(preset, from, to, fallback = '30d') {
  if (preset === 'custom' && !validateRange(from, to)) return { preset: 'custom', from, to };
  const def = PRESETS.find((p) => p.value === preset) ?? PRESETS.find((p) => p.value === fallback);
  const end = new Date();
  const start = new Date(end.getTime() - (def.days - 1) * DAY);
  return { preset: def.value, from: iso(start), to: iso(end) };
}

export function describeRange({ preset, from, to }) {
  return PRESETS.find((p) => p.value === preset)?.label ?? `${formatDay(from)} – ${formatDay(to)}`;
}
