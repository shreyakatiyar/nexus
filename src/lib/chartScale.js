// "Nice" axis ticks (1, 2, 5 x 10^n) so labels read 0 / 500 / 1,000 instead of 650 / 1.3K.
function niceNum(x, round) {
  const exp = Math.floor(Math.log10(x));
  const f = x / 10 ** exp;
  const nf = round ? (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) : (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10);
  return nf * 10 ** exp;
}

export function niceTicks(min, max, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (max === min) { max += 1; min = Math.max(0, min - 1); }
  const step = niceNum(niceNum(max - min, false) / (count - 1), true);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Number(t.toFixed(10)));
  return ticks;
}

/** Ticks covering every series value; anchored at zero for bars/areas that encode magnitude. */
export function ticksFor(data, keys, zeroBased) {
  let lo = Infinity, hi = -Infinity;
  for (const row of data) for (const k of keys) {
    const v = row[k];
    if (typeof v === 'number') { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  if (lo === Infinity) return [0, 1];
  return niceTicks(zeroBased ? Math.min(0, lo) : lo, hi);
}
