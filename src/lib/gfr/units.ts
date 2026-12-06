const ACT_TO_BQ: Record<string, number> = {
  Bq: 1,
  kBq: 1e3,
  MBq: 1e6,
  GBq: 1e9,
  µCi: 3.7e4,
  mCi: 3.7e7,
  Ci: 3.7e10,
};
export const ACT_UNITS = ["kBq", "MBq", "GBq", "µCi", "mCi", "Ci"];
export function toBq(v: string | number, unit: string) {
  return (parseFloat(String(v)) || 0) * (ACT_TO_BQ[unit] || 1);
}
export function fromBq(bq: number, unit: string) {
  return bq / (ACT_TO_BQ[unit] || 1);
}
const ACT_DP: Record<string, number> = {
  Bq: 0,
  kBq: 2,
  MBq: 4,
  GBq: 6,
  µCi: 2,
  mCi: 4,
  Ci: 7,
};
/** Format a Bq activity in whichever unit the user is working in (their
 * chosen pre-injection-activity unit), so the displayed net dose always
 * matches the unit they entered rather than being locked to one system. */
export function fmtActivity(bq: number, unit = "MBq") {
  unit = unit || "MBq";
  const dp = ACT_DP[unit] != null ? ACT_DP[unit] : 4;
  return fromBq(bq, unit).toFixed(dp) + " " + unit;
}
const VOL_TO_ML: Record<string, number> = { mL: 1, L: 1000 };
export function toML(v: string | number, unit: string) {
  return (parseFloat(String(v)) || 0) * (VOL_TO_ML[unit] || 1);
}
