// A limit of 0 means unlimited. Levels drive both colour and wording, so the state is
// never conveyed by colour alone.
export function usageLevel(used, limit) {
  if (!limit) return { ratio: null, level: 'unlimited', label: 'Unlimited' };
  const ratio = used / limit;
  if (ratio >= 1) return { ratio, level: 'over', label: 'Over limit' };
  if (ratio >= 0.8) return { ratio, level: 'near', label: 'Near limit' };
  return { ratio, level: 'ok', label: 'Within limit' };
}

/** Prorated charge for moving up a plan with `daysLeft` of `periodDays` remaining. */
export function prorate(fromPrice, toPrice, daysLeft, periodDays) {
  if (toPrice <= fromPrice || periodDays <= 0) return 0;
  return Math.round((toPrice - fromPrice) * (Math.max(0, daysLeft) / periodDays) * 100) / 100;
}
