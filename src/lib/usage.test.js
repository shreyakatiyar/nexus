import { prorate, usageLevel } from './usage';

describe('usageLevel', () => {
  it('classifies usage against a limit', () => {
    expect(usageLevel(10, 100).level).toBe('ok');
    expect(usageLevel(80, 100).level).toBe('near');
    expect(usageLevel(99, 100).level).toBe('near');
    expect(usageLevel(100, 100).level).toBe('over');
    expect(usageLevel(150, 100).label).toBe('Over limit');
  });
  it('treats a zero limit as unlimited', () => {
    expect(usageLevel(1e9, 0)).toEqual({ ratio: null, level: 'unlimited', label: 'Unlimited' });
  });
});

describe('prorate', () => {
  it('charges the price difference for the remaining part of the period', () => {
    expect(prorate(99, 499, 15, 30)).toBe(200);
    expect(prorate(99, 499, 30, 30)).toBe(400);
    expect(prorate(99, 499, 0, 30)).toBe(0);
  });
  it('never charges for a downgrade or a bad period', () => {
    expect(prorate(499, 99, 15, 30)).toBe(0);
    expect(prorate(99, 499, 10, 0)).toBe(0);
  });
});
