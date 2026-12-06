export const LN2 = Math.log(2);
export function dt(dateStr: string, timeStr: string) {
  if (!dateStr || !timeStr) return null;
  const d = new Date(dateStr + "T" + timeStr + ":00");
  return isNaN(d.getTime()) ? null : d;
}
export function minutesBetween(a: Date | null, b: Date | null) {
  if (!a || !b) return null;
  return (b.getTime() - a.getTime()) / 60000;
}

/** Decay-correct a measured activity from its own measurement time to a reference time. */
export function decayCorrectToRef(
  measured: number,
  tMeasured: Date | null,
  tRef: Date | null,
  halfLifeMin: number | null,
) {
  if (
    measured == null ||
    !isFinite(measured) ||
    !tMeasured ||
    !tRef ||
    !halfLifeMin
  )
    return measured;
  const lambda = LN2 / halfLifeMin;
  const dMin = (tRef.getTime() - tMeasured.getTime()) / 60000;
  return measured * Math.exp(-lambda * dMin);
}
