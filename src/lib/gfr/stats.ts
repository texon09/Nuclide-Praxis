export function multiStats(vals: string[]) {
  const nums = (vals || [])
    .map((v) => parseFloat(v))
    .filter((v) => isFinite(v));
  if (nums.length === 0)
    return { mean: null, sd: null, cv: null, n: 0, has: false };
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  if (nums.length === 1) return { mean, sd: null, cv: null, n: 1, has: false };
  const variance =
    nums.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (nums.length - 1);
  const sd = Math.sqrt(variance);
  const cv = mean !== 0 ? (sd / Math.abs(mean)) * 100 : null;
  return { mean, sd, cv, n: nums.length, has: true };
}
