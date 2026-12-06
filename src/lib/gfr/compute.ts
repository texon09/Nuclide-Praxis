import type { GfrState, Sample } from "./types";
import { TRACERS, METHODS } from "./catalog";
import { toBq, toML } from "./units";
import { LN2, dt, minutesBetween, decayCorrectToRef } from "./decay";
import { bsaFor } from "./bsa";
import { bmCoeffFor } from "./bm";
import { multiStats } from "./stats";
export function compute(state: GfrState) {
  const tr =
    state.tracerKey === "other"
      ? {
          ...TRACERS.other,
          halfLifeMin: parseFloat(state.customTracerHalfLife) || null,
        }
      : TRACERS[state.tracerKey];

  const injT = dt(state.dose.injDate, state.dose.injTime);
  const preT = dt(state.dose.preDate, state.dose.preTime);
  const resT = dt(state.dose.residualDate, state.dose.residualTime);
  const s1 = state.samples[0],
    s2 = state.samples[1];
  const draw1 = dt(s1.drawDate, s1.drawTime),
    count1 = dt(s1.countDate, s1.countTime);
  const draw2 = dt(s2.drawDate, s2.drawTime),
    count2 = dt(s2.countDate, s2.countTime);
  const stdAssayT = dt(state.standard.assayDate, state.standard.assayTime);

  const halfLife = tr.halfLifeMin;
  const canDecay = !!(halfLife && injT);

  /* ---- Dose: dose-calibrator (direct activity) path ---- */
  const preBq = toBq(state.dose.preActivity, state.dose.preUnit);
  const resBq = toBq(state.dose.residualActivity, state.dose.residualUnit);
  const tubBq = toBq(state.dose.tubingActivity, state.dose.tubingUnit);
  const preBqCorr =
    canDecay && preT ? decayCorrectToRef(preBq, preT, injT, halfLife) : preBq;
  const resBqCorr =
    canDecay && resT ? decayCorrectToRef(resBq, resT, injT, halfLife) : resBq;
  const tubBqCorr =
    canDecay && resT && tubBq
      ? decayCorrectToRef(tubBq, resT, injT, halfLife)
      : tubBq;
  const netDoseBq_calibrator = preBqCorr - resBqCorr - tubBqCorr;

  /* ---- Dose: gamma-camera full/empty count-ratio path ----
   * Patient full syringe (pre-injection), patient empty syringe (post-injection
   * residual), an optional tubing/needle residual reading, and standard full &
   * empty are each imaged/read INDIVIDUALLY — each has its own counting time,
   * since in practice these readings are taken in sequence rather than all at
   * once. Each net count rate is decay-corrected from its own counting time
   * back to injection time before the ratio is formed, so the readings no
   * longer need to share a single counting session. Because the net dose is
   * ultimately a RATIO of (patient net counts) to (standard net counts),
   * gamma-camera counting efficiency and geometry still cancel, as long as
   * every reading used the same camera/geometry — no explicit efficiency
   * value is entered, matching the well-counter calibration logic used
   * elsewhere in this tool.
   * Net dose = [(PatFull−PatEmpty−TubRes) / (StdFull−StdEmpty)] × StdActivity   (all decay-corrected to injection time)
   */
  const gcBg = parseFloat(state.dose.gcBg) || 0;
  const gcDurRaw = parseFloat(state.dose.gcDuration) || 1;
  const gcDur = state.dose.gcDurationUnit === "sec" ? gcDurRaw / 60 : gcDurRaw; // normalize to minutes
  function gcNetAtInjT(grossVal: string, countDate: string, countTime: string) {
    const g = parseFloat(grossVal);
    if (!isFinite(g)) return null;
    const net = (g - gcBg) / gcDur;
    const t = dt(countDate, countTime);
    return canDecay && t ? decayCorrectToRef(net, t, injT, halfLife) : net;
  }
  const gcPreCountT = dt(state.dose.gcPreCountDate, state.dose.gcPreCountTime);
  const gcPostCountT = dt(
    state.dose.gcPostCountDate,
    state.dose.gcPostCountTime,
  );
  const gcTubCountT = dt(state.dose.gcTubCountDate, state.dose.gcTubCountTime);
  const gcStdFullCountT = dt(
    state.dose.gcStdFullCountDate,
    state.dose.gcStdFullCountTime,
  );
  const gcStdEmptyCountT = dt(
    state.dose.gcStdEmptyCountDate,
    state.dose.gcStdEmptyCountTime,
  );
  const gcPatFullNet = gcNetAtInjT(
    state.dose.gcPatFull,
    state.dose.gcPreCountDate,
    state.dose.gcPreCountTime,
  );
  const gcPatEmptyNet = gcNetAtInjT(
    state.dose.gcPatEmpty,
    state.dose.gcPostCountDate,
    state.dose.gcPostCountTime,
  );
  const gcTubNet = state.dose.gcTubGross
    ? gcNetAtInjT(
        state.dose.gcTubGross,
        state.dose.gcTubCountDate,
        state.dose.gcTubCountTime,
      )
    : 0;
  const gcStdFullNet = gcNetAtInjT(
    state.dose.gcStdFull,
    state.dose.gcStdFullCountDate,
    state.dose.gcStdFullCountTime,
  );
  const gcStdEmptyNet = gcNetAtInjT(
    state.dose.gcStdEmpty,
    state.dose.gcStdEmptyCountDate,
    state.dose.gcStdEmptyCountTime,
  );
  const gcPatNetCounts =
    gcPatFullNet != null && gcPatEmptyNet != null
      ? gcPatFullNet - gcPatEmptyNet - (gcTubNet || 0)
      : null;
  const gcStdNetCounts =
    gcStdFullNet != null && gcStdEmptyNet != null
      ? gcStdFullNet - gcStdEmptyNet
      : null;
  const gcRatio =
    gcPatNetCounts != null && gcStdNetCounts
      ? gcPatNetCounts / gcStdNetCounts
      : null;

  /* ---- Standard net count rate ---- */
  const stdCountT = dt(state.standard.countDate, state.standard.countTime);
  const stdReplicates = multiStats([
    state.standard.grossA,
    state.standard.grossB,
    state.standard.grossC,
    state.standard.grossD,
  ]);
  const stdGross = stdReplicates.mean;
  const stdEmpty = parseFloat(state.standard.emptyCounts) || 0;
  const stdBg = parseFloat(state.standard.bg) || 0;
  const stdDur = parseFloat(state.standard.duration) || 1;
  const stdCPMraw = isFinite(Number(stdGross))
    ? (Number(stdGross) - stdEmpty - stdBg) / stdDur
    : null;
  const stdCPM =
    stdCPMraw != null && canDecay && stdCountT
      ? decayCorrectToRef(stdCPMraw, stdCountT, injT, halfLife)
      : stdCPMraw;
  const stdActBqRaw = toBq(state.standard.activity, state.standard.unit);
  const stdActBq =
    stdActBqRaw && canDecay && stdAssayT
      ? decayCorrectToRef(stdActBqRaw, stdAssayT, injT, halfLife)
      : stdActBqRaw;

  // Gamma-camera net dose, completed now that stdActBq (decay-corrected to
  // injection time) is available: ratio of net counts × standard activity.
  const netDoseBq_gc = gcRatio != null && stdActBq ? gcRatio * stdActBq : null;
  const doseMethod =
    state.dose.method === "gammacamera" ? "gammacamera" : "calibrator";
  const netDoseBq =
    doseMethod === "gammacamera" ? netDoseBq_gc : netDoseBq_calibrator;

  const vstdML = toML(state.standard.vstd, state.standard.vstdUnit);
  const stdAliquotML =
    toML(state.standard.aliquotVol, state.standard.aliquotVolUnit) || 1;

  /* ---- Per-sample net count rate + Pi calibration (%ID/L) ---- */
  function sampleCPM(s: Sample) {
    const rep = multiStats([s.grossA, s.grossB, s.grossC, s.grossD]);
    const bg = parseFloat(s.bg) || 0;
    const dur = parseFloat(s.duration) || 1;
    const netCPM = rep.mean != null ? (rep.mean - bg) / dur : null;
    const volML = toML(s.plasmaVolume, s.volUnit) || 1;
    return {
      netCPM,
      cv: rep.cv,
      n: rep.n,
      hasDup: rep.has,
      negativeNet: netCPM != null && netCPM < 0,
      volML,
    };
  }
  const c1 = sampleCPM(s1),
    c2s = sampleCPM(s2);

  function piPercentPerL(
    sampleCPMVal: number | null,
    countTime: Date | null,
    sampleVolML: number,
  ) {
    if (
      sampleCPMVal == null ||
      stdCPM == null ||
      !stdActBq ||
      !netDoseBq ||
      !vstdML
    )
      return null;
    const decayCorrCPM =
      canDecay && countTime && injT
        ? decayCorrectToRef(sampleCPMVal, countTime, injT, halfLife)
        : sampleCPMVal;
    const vstdL = vstdML / 1000;
    const volCorr = stdAliquotML / (sampleVolML || 1);
    return (
      (stdActBq / netDoseBq) * (decayCorrCPM / stdCPM) * volCorr * (100 / vstdL)
    );
  }

  const P1 = piPercentPerL(c1.netCPM, count1, c1.volML);
  const P2 = piPercentPerL(c2s.netCPM, count2, c2s.volML);

  const t1min = minutesBetween(injT, draw1);
  const t2min = minutesBetween(injT, draw2);

  /* ---- Slope-intercept fit ---- */
  let k: number | null = null,
    C0: number | null = null,
    halfLifeBio: number | null = null,
    AUC: number | null = null,
    GFR_SI: number | null = null;
  if (
    P1 != null &&
    P2 != null &&
    t1min != null &&
    t2min != null &&
    t2min > t1min &&
    P1 > 0 &&
    P2 > 0
  ) {
    k = Math.log(P1 / P2) / (t2min - t1min);
    C0 = P1 * Math.exp(k * t1min);
    halfLifeBio = k > 0 ? LN2 / k : null;
    AUC = k > 0 ? C0 / k : null;
    GFR_SI = AUC ? (100 / AUC) * 1000 : null; // L/min -> mL/min
  }

  /* ---- BSA ---- */
  const w = parseFloat(state.patient.weight),
    h = parseFloat(state.patient.height);
  let BSA: number | null = null;
  if (isFinite(w) && isFinite(h) && w > 0 && h > 0) {
    BSA = bsaFor(state.options.bsaFormula, w, h);
  }

  /* ---- BSA normalize + BM correction ---- */
  let GFR_SI_norm: number | null = null,
    coeff: ReturnType<typeof bmCoeffFor> | null = null,
    GFR_BM_norm: number | null = null,
    GFR_BM_abs: number | null = null,
    VD: number | null = null,
    VDexpected: number | null = null;
  if (GFR_SI != null && BSA) {
    GFR_SI_norm = GFR_SI * (1.73 / BSA);
    coeff = bmCoeffFor(state.options.bmCoeff, state.patient.age);
    GFR_BM_norm = coeff.a * GFR_SI_norm - coeff.b * Math.pow(GFR_SI_norm, 2);
    GFR_BM_abs = GFR_BM_norm * (BSA / 1.73);
  }
  if (C0) {
    VD = 100 / C0;
    VDexpected = BSA ? 8 * BSA : null;
  }

  /* ---- Single-sample methods (Fleming 2005 / Gref & Karp 2009) ---- */
  let Vapp1_L: number | null = null,
    Vapp1norm_L: number | null = null,
    ECV_mL: number | null = null,
    single_GFR_norm: number | null = null,
    single_GFR_abs: number | null = null;
  if (
    state.method !== "twopoint" &&
    P1 != null &&
    P1 > 0 &&
    BSA &&
    t1min != null
  ) {
    Vapp1_L = 100 / P1;
    Vapp1norm_L = Vapp1_L * (1.73 / BSA);
    if (state.method === "single-fleming") {
      const t = t1min;
      single_GFR_norm =
        (1 / t) *
        (-11297 -
          4883 * BSA -
          41.9 * t +
          (5862 + 1282 * BSA + 15.5 * t) * Math.log(Vapp1norm_L));
    } else if (state.method === "single-grefkarp") {
      ECV_mL = 8116.6 * BSA - 28.2;
      const Vapp1_mL = Vapp1_L * 1000;
      if (ECV_mL > 0 && Vapp1_mL > 0) {
        single_GFR_norm =
          -Math.log(ECV_mL / Vapp1_mL) * (ECV_mL / t1min) * (1.73 / BSA);
      }
    }
    if (single_GFR_norm != null && isFinite(single_GFR_norm)) {
      single_GFR_abs = single_GFR_norm * (BSA / 1.73);
      GFR_SI_norm = single_GFR_norm;
      GFR_BM_norm = single_GFR_norm;
      GFR_SI = single_GFR_abs;
      GFR_BM_abs = single_GFR_abs;
      coeff = {
        a: 1,
        b: 0,
        label:
          METHODS[state.method].label +
          " (direct regression — no BM correction applied)",
      };
    }
  }

  return {
    tracer: tr,
    injT,
    preT,
    resT,
    draw1,
    count1,
    draw2,
    count2,
    stdAssayT,
    stdCountT,
    preBq,
    resBq,
    tubBq,
    preBqCorr,
    resBqCorr,
    tubBqCorr,
    netDoseBq,
    doseMethod,
    netDoseBq_calibrator,
    netDoseBq_gc,
    gcPreCountT,
    gcPostCountT,
    gcTubCountT,
    gcStdFullCountT,
    gcStdEmptyCountT,
    gcPatFullNet,
    gcPatEmptyNet,
    gcTubNet,
    gcStdFullNet,
    gcStdEmptyNet,
    gcPatNetCounts,
    gcStdNetCounts,
    gcRatio,
    stdReplicates,
    stdCPMraw,
    stdCPM,
    stdActBqRaw,
    stdActBq,
    vstdML,
    stdAliquotML,
    c1,
    c2s,
    P1,
    P2,
    t1min,
    t2min,
    k,
    C0,
    halfLifeBio,
    AUC,
    GFR_SI,
    BSA,
    GFR_SI_norm,
    coeff,
    GFR_BM_norm,
    GFR_BM_abs,
    VD,
    VDexpected,
    canDecay,
    halfLife,
    method: state.method,
    Vapp1_L,
    Vapp1norm_L,
    ECV_mL,
    single_GFR_norm,
    single_GFR_abs,
  };
}
