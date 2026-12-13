import { niceTicks, ticksFor } from './chartScale';
import { resolveRange, validateRange, todayISO, daysBetween } from './dateRange';

describe('niceTicks', () => {
  it('produces round, evenly spaced ticks covering the range', () => {
    const t = niceTicks(0, 2600);
    expect(t[0]).toBe(0);
    expect(t.at(-1)).toBeGreaterThanOrEqual(2600);
    const steps = new Set(t.slice(1).map((v, i) => v - t[i]));
    expect(steps.size).toBe(1);
    expect([...steps][0] % 100).toBe(0);
  });
  it('handles a flat series', () => {
    const t = niceTicks(5, 5);
    expect(t.length).toBeGreaterThan(1);
    expect(t[0]).toBeLessThanOrEqual(5);
    expect(t.at(-1)).toBeGreaterThanOrEqual(5);
  });
  it('anchors bars at zero but lets lines float', () => {
    const data = [{ v: 1800 }, { v: 2900 }];
    expect(ticksFor(data, ['v'], true)[0]).toBe(0);
    expect(ticksFor(data, ['v'], false)[0]).toBeGreaterThan(0);
  });
});

describe('date ranges', () => {
  it('resolves presets to inclusive windows ending today', () => {
    const r = resolveRange('7d');
    expect(r.to).toBe(todayISO());
    expect(daysBetween(r.from, r.to)).toBe(7);
  });
  it('falls back to the default preset for junk input', () => {
    expect(resolveRange('nonsense').preset).toBe('30d');
    expect(resolveRange('custom', 'x', 'y').preset).toBe('30d');
  });
  it('accepts a valid custom range', () => {
    expect(resolveRange('custom', '2026-01-01', '2026-02-01')).toEqual({ preset: 'custom', from: '2026-01-01', to: '2026-02-01' });
  });
  it('validates custom ranges', () => {
    expect(validateRange('2026-02-01', '2026-01-01')).toMatch(/before/);
    expect(validateRange('2020-01-01', '2026-01-01')).toMatch(/exceed/);
    expect(validateRange('2026-01-01', '2999-01-01')).toMatch(/future/);
    expect(validateRange('2026-01-01', '2026-01-31')).toBeNull();
  });
});
