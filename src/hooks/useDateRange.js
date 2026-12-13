import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { resolveRange } from '@/lib/dateRange';

const GRANULARITIES = ['day', 'week', 'month'];

/**
 * Date range and granularity stored in the URL (?range=90d | ?range=custom&from=..&to=..&g=week),
 * so a filtered view survives reloads and can be shared. Invalid values fall back to defaults.
 */
export function useDateRange(defaultPreset = '30d') {
  const [params, setParams] = useSearchParams();
  const preset = params.get('range') ?? defaultPreset;
  const from = params.get('from');
  const to = params.get('to');
  const g = params.get('g');

  const range = useMemo(() => resolveRange(preset, from, to, defaultPreset), [preset, from, to, defaultPreset]);
  const granularity = GRANULARITIES.includes(g) ? g : 'auto';

  const update = useCallback((mutate) => {
    const next = new URLSearchParams(window.location.search); // live URL: see useUrlTableState
    mutate(next);
    setParams(next, { replace: true });
  }, [setParams]);

  const setPreset = useCallback((value) => update((n) => {
    n.set('range', value); n.delete('from'); n.delete('to');
  }), [update]);

  const setCustom = useCallback((f, t) => update((n) => {
    n.set('range', 'custom'); n.set('from', f); n.set('to', t);
  }), [update]);

  const setGranularity = useCallback((value) => update((n) => {
    if (value === 'auto') n.delete('g'); else n.set('g', value);
  }), [update]);

  return { range, granularity, setPreset, setCustom, setGranularity };
}
