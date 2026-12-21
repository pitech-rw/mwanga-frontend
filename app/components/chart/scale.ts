/**
 * Clean axis ticks (steps of 1, 2 or 5 × a power of ten) covering `[min, max]`, about `count` of them.
 * With `integer`, steps are whole numbers (counts never get a 0.5 tick).
 */
export function niceTicks(min: number, max: number, count = 4, integer = false): number[] {
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (hi === lo) {
    hi = lo + 1;
  }
  const rough = (hi - lo) / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  let step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  if (integer) {
    step = Math.max(1, Math.round(step));
  }
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  const ticks: number[] = [];
  for (let value = lo; value <= hi + step / 2; value += step) {
    ticks.push(Number(value.toFixed(decimals)));
  }
  return ticks;
}
