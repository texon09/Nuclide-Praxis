import type { GfrState, Sample } from "./types";
import { METHODS, SINGLE_SAMPLE_ERROR_NOTE } from "./catalog";
import { compute } from "./compute";
import { toML, fmtActivity } from "./units";
import { multiStats } from "./stats";
export type QCRow = {
  level: "err" | "warn" | "ok";
  title: string;
  detail: string;
};
export function runQC(state: GfrState, c = compute(state)) {
  const rows: QCRow[] = [];
  const push = (level: QCRow["level"], title: string, detail: string) =>
    rows.push({ level, title, detail });

  if (c.tracer.supported === "unverified") {
    push("warn", "Tracer not fully validated for this protocol", c.tracer.note);
  } else if (c.tracer.supported === "unknown") {
    push("warn", "Custom tracer — no shipped validation", c.tracer.note);
  } else if (c.tracer.supported === "full") {
    push(
      "ok",
      "Tracer validated for slope-intercept + BM correction",
      c.tracer.reference,
    );
  }
  if (state.tracerKey === "other" && !c.halfLife) {
    push(
      "err",
      "Custom tracer half-life missing",
      "Enter a physical half-life to enable decay correction and the clearance calculation.",
    );
  }

  const twopoint = state.method === "twopoint";

  if (!c.injT)
    push(
      "err",
      "Injection date/time missing",
      "Required as the reference time for every decay correction and elapsed-time calculation.",
    );
  if (!c.draw1)
    push(
      "err",
      twopoint ? "Sample 1 draw time missing" : "Sample draw time missing",
      "Required to compute elapsed time and fit the calculation.",
    );
  if (twopoint && !c.draw2)
    push(
      "err",
      "Sample 2 draw time missing",
      "Required to compute t₄ and fit k.",
    );
  if (!c.count1)
    push(
      "warn",
      twopoint
        ? "Sample 1 counting time missing"
        : "Sample counting time missing",
      "Assumed equal to draw time — decay between draw and counting will not be corrected.",
    );
  if (twopoint && !c.count2)
    push(
      "warn",
      "Sample 2 counting time missing",
      "Assumed equal to draw time — decay between draw and counting will not be corrected.",
    );

  if (c.injT && c.draw1 && c.draw1 < c.injT)
    push(
      "err",
      twopoint
        ? "Sample 1 drawn before injection"
        : "Sample drawn before injection",
      "Check dates/times — a negative elapsed time is not physically valid.",
    );
  if (c.draw1 && c.count1 && c.count1 < c.draw1)
    push(
      "err",
      twopoint
        ? "Sample 1 counted before it was drawn"
        : "Sample counted before it was drawn",
      "Check the counting timestamp.",
    );
  if (c.resT && c.injT && c.resT < c.injT)
    push(
      "warn",
      "Residual syringe assay logged before injection time",
      "Residual activity is normally assayed after the injection is given — verify the timestamp.",
    );
  if (twopoint) {
    if (c.injT && c.draw2 && c.draw2 < c.injT)
      push("err", "Sample 2 drawn before injection", "Check dates/times.");
    if (c.draw1 && c.draw2 && c.draw2 <= c.draw1)
      push(
        "err",
        "Sample 2 is not after Sample 1",
        "The second sample must be drawn later than the first.",
      );
    if (c.draw2 && c.count2 && c.count2 < c.draw2)
      push(
        "err",
        "Sample 2 counted before it was drawn",
        "Check the counting timestamp.",
      );
  }

  if (twopoint) {
    if (c.t1min != null) {
      if (c.t1min < 115)
        push(
          "err",
          "Sample 1 drawn too early (< ~115 min)",
          "BNMS requires the first sample no earlier than 2 h post-injection, to avoid contamination from the fast distribution-phase exponential.",
        );
      else if (c.t1min > 150)
        push(
          "warn",
          "Sample 1 drawn well past the nominal 2 h mark",
          `Actual elapsed time ${c.t1min.toFixed(0)} min — still usable since actual times are used in the fit, but confirm this was intended.`,
        );
      else
        push(
          "ok",
          "Sample 1 timing within the expected 2 h window",
          `${c.t1min.toFixed(0)} min post-injection.`,
        );
    }
    if (c.t2min != null) {
      if (c.t2min < 175)
        push(
          "warn",
          "Sample 2 drawn before the BNMS 3–5 h window",
          `Actual elapsed time ${c.t2min.toFixed(0)} min — below the guideline’s recommended 3–5 h range for the second sample in normal renal function.`,
        );
      else if (c.t2min > 305)
        push(
          "warn",
          "Sample 2 drawn after the BNMS 3–5 h window",
          `Actual elapsed time ${c.t2min.toFixed(0)} min — above the guideline’s recommended range (may still be appropriate in reduced renal function).`,
        );
      else
        push(
          "ok",
          "Sample 2 timing within the expected 3–5 h window",
          `${c.t2min.toFixed(0)} min post-injection.`,
        );
    }
    if (c.P1 != null && c.P2 != null) {
      if (c.P2 >= c.P1) {
        push(
          "err",
          "QC WARNING: 4-hour plasma activity is not lower than the 2-hour value",
          "Verify sample identification, counting, decay correction, and data entry.",
        );
      } else {
        push(
          "ok",
          "Plasma level declines correctly between samples",
          `C(t₂)=${c.P1.toFixed(4)} %ID/L → C(t₄)=${c.P2.toFixed(4)} %ID/L`,
        );
      }
    }
  } else if (state.method === "single-fleming") {
    if (c.t1min != null) {
      const elapsed = c.t1min;
      const nearest = [120, 180, 240, 360].reduce((a, b) =>
        Math.abs(b - elapsed) < Math.abs(a - elapsed) ? b : a,
      );
      if (c.t1min < 105 || c.t1min > 375)
        push(
          "err",
          "Sample time far outside the validated 2–6 h window",
          `${c.t1min.toFixed(0)} min post-injection. Fleming 2005 was validated at 2, 3, 4 and 6 h (120/180/240/360 min) specifically — this is well outside that range.`,
        );
      else if (Math.abs(nearest - c.t1min) > 20)
        push(
          "warn",
          "Sample time between the validated discrete time points",
          `${c.t1min.toFixed(0)} min — Fleming 2005 was validated at exactly 2, 3, 4 and 6 h; this falls between those points and is extrapolated by the continuous form of the equation, not directly validated.`,
        );
      else
        push(
          "ok",
          "Sample timing at/near a validated Fleming 2005 time point",
          `${c.t1min.toFixed(0)} min post-injection (nearest validated point: ${nearest / 60} h).`,
        );
    }
    if (c.single_GFR_norm != null && c.single_GFR_norm < 25) {
      push(
        "warn",
        "Computed GFR is below the ~25 mL/min/1.73m² range this method targets",
        `${c.single_GFR_norm.toFixed(1)} mL/min/1.73m² — for reduced renal function, the Gref & Karp 2009 24 h method is the guideline-recommended alternative rather than this one.`,
      );
    }
  } else if (state.method === "single-grefkarp") {
    if (c.tracer && state.tracerKey !== "tc99m-dtpa") {
      push(
        "warn",
        "Gref & Karp 2009 was derived and validated for ⁹⁹ᵐTc-DTPA specifically",
        `Selected tracer: ${c.tracer.name}. Its applicability to other tracers was not independently confirmed in building this tool — treat this combination as unverified.`,
      );
    }
    if (c.t1min != null) {
      if (c.t1min < 1320 || c.t1min > 1560)
        push(
          "warn",
          "Sample time far from the validated ~24 h window",
          `${c.t1min.toFixed(0)} min (${(c.t1min / 60).toFixed(1)} h) post-injection — Gref & Karp 2009 targets a sample at approximately 24 h.`,
        );
      else
        push(
          "ok",
          "Sample timing near the validated ~24 h window",
          `${(c.t1min / 60).toFixed(1)} h post-injection.`,
        );
    }
    if (c.single_GFR_norm != null && c.single_GFR_norm > 25) {
      push(
        "warn",
        "Computed GFR is above the ~25 mL/min/1.73m² range this method targets",
        `${c.single_GFR_norm.toFixed(1)} mL/min/1.73m² — this method was intended for reduced renal function; the Fleming 2005 same-day method is the guideline-recommended alternative for higher GFR.`,
      );
    }
  }
  if (!twopoint) {
    push(
      "warn",
      METHODS[state.method].short +
        ": larger error margin than the two-point method",
      SINGLE_SAMPLE_ERROR_NOTE,
    );
  }

  if (!state.standard.grossA)
    push(
      "err",
      "Standard gross counts missing (Reading 1)",
      "At least the first well-counter reading of the diluted standard aliquot is required.",
    );
  if (
    c.stdReplicates &&
    c.stdReplicates.mean != null &&
    isFinite(c.stdReplicates.mean)
  ) {
    const net =
      c.stdReplicates.mean -
      (parseFloat(state.standard.emptyCounts) || 0) -
      (parseFloat(state.standard.bg) || 0);
    if (net <= 0)
      push(
        "err",
        "Standard: net count rate is zero or negative after subtracting empty-tube and background counts",
        "Re-prepare the standard and re-count.",
      );
  }
  if (state.standard.grossA && c.canDecay && !c.stdCountT) {
    push(
      "warn",
      "Standard counting date/time not entered",
      "The diluted standard is often counted in the well counter well after injection (e.g. the next day). Without its own counting timestamp, these counts cannot be decay-corrected to injection time and the calculated plasma concentration will be overstated — for a same-day standard count this is negligible, but for a next-day count (~4 half-lives for 99mTc) it can inflate %ID/L roughly 15–20-fold and understate GFR by the same factor. Enter the date/time the standard aliquot was actually counted.",
    );
  }
  if (
    isFinite(parseFloat(state.standard.activity)) &&
    c.canDecay &&
    !c.stdAssayT
  ) {
    push(
      "warn",
      "Standard activity reference date/time not entered",
      "Without this timestamp the entered standard activity cannot be decay-corrected to injection time, which biases the calibration if the activity was assayed at a different time.",
    );
  }
  (function volCheck() {
    const stdVol = parseFloat(state.standard.aliquotVol);
    if (!isFinite(stdVol) || stdVol <= 0) return;
    const activeSamples = twopoint
      ? [state.samples[0], state.samples[1]]
      : [state.samples[0]];
    activeSamples.forEach((s) => {
      const sVol = parseFloat(s.plasmaVolume);
      if (!isFinite(sVol) || sVol <= 0) return;
      const stdVolML = toML(stdVol, state.standard.aliquotVolUnit);
      const sVolML = toML(sVol, s.volUnit);
      if (Math.abs(stdVolML - sVolML) > 0.01 * Math.max(stdVolML, sVolML)) {
        push(
          "warn",
          `${s.label}: counted plasma volume differs from the standard's counted aliquot`,
          `Standard aliquot: ${stdVolML} mL vs. this sample: ${sVolML} mL. The calculation corrects for this automatically, but confirm this difference is intentional and not a pipetting/data-entry slip.`,
        );
      }
    });
  })();
  const dupCheckSamples: [Sample, string][] = twopoint
    ? [
        [state.samples[0], "Sample 1"],
        [state.samples[1], "Sample 2"],
      ]
    : [[state.samples[0], "Sample"]];
  dupCheckSamples
    .map(([s, label]) => s1QC(s, label))
    .forEach((r) => r && push(r.level, r.title, r.detail));
  function s1QC(s: Sample, label: string): QCRow | null {
    const rep = multiStats([s.grossA, s.grossB, s.grossC, s.grossD]);
    if (rep.mean != null) {
      const net = rep.mean - (parseFloat(s.bg) || 0);
      if (net <= 0)
        return {
          level: "err",
          title: `${label}: background-corrected count is zero or negative`,
          detail: "Reject — counting or background error; re-count.",
        };
    }
    return null;
  }

  [state.samples[0], state.samples[1]].forEach((s) => {
    const dp = multiStats([s.grossA, s.grossB, s.grossC, s.grossD]);
    if (dp.has && dp.cv != null) {
      if (dp.cv > 3)
        push(
          "warn",
          `${s.label}: replicate counts disagree by ${dp.cv.toFixed(1)}% CV (n=${dp.n})`,
          "Exceeds the ~3% BNMS threshold — re-prepare/re-count, or repeat the study if persistent.",
        );
      else
        push(
          "ok",
          `${s.label}: replicate counts agree (${dp.cv.toFixed(1)}% CV, n=${dp.n})`,
          "Within the ~3% BNMS threshold.",
        );
    }
  });
  if (c.stdReplicates && c.stdReplicates.has && c.stdReplicates.cv != null) {
    if (c.stdReplicates.cv > 3)
      push(
        "warn",
        `Standard: replicate counts disagree by ${c.stdReplicates.cv.toFixed(1)}% CV (n=${c.stdReplicates.n})`,
        "Exceeds the ~3% BNMS threshold — re-prepare/re-count the diluted standard aliquot, or repeat the study if persistent.",
      );
    else
      push(
        "ok",
        `Standard: replicate counts agree (${c.stdReplicates.cv.toFixed(1)}% CV, n=${c.stdReplicates.n})`,
        "Within the ~3% BNMS threshold.",
      );
  }

  if (c.doseMethod === "calibrator") {
    if (!state.dose.preActivity)
      push(
        "err",
        "Pre-injection activity missing",
        "Required to compute net administered activity.",
      );
    if (c.preBq > 0 && c.resBq >= c.preBq)
      push(
        "err",
        "Residual activity ≥ pre-injection activity",
        "This would give a zero or negative administered dose — check units and values.",
      );
  } else {
    if (!state.dose.gcPatFull)
      push(
        "err",
        "Patient full-syringe (pre-injection) counts missing",
        "Required to compute net administered activity via the gamma-camera ratio method.",
      );
    if (!state.dose.gcPreCountDate || !state.dose.gcPreCountTime)
      push(
        "warn",
        "Pre-injection counting time not entered",
        "Needed to decay-correct this reading to injection time.",
      );
    if (!state.dose.gcPatEmpty)
      push(
        "err",
        "Patient empty-syringe (post-injection residual) counts missing",
        "Required to compute net administered activity via the gamma-camera ratio method.",
      );
    if (!state.dose.gcPostCountDate || !state.dose.gcPostCountTime)
      push(
        "warn",
        "Post-injection counting time not entered",
        "Needed to decay-correct this reading to injection time.",
      );
    if (
      state.dose.gcTubGross &&
      (!state.dose.gcTubCountDate || !state.dose.gcTubCountTime)
    )
      push(
        "warn",
        "Tubing/needle residual counting time not entered",
        "Needed to decay-correct this reading to injection time.",
      );
    if (!state.dose.gcStdFull)
      push(
        "err",
        "Standard full counts missing",
        "Required as the calibration reference for the gamma-camera ratio method.",
      );
    if (!state.dose.gcStdFullCountDate || !state.dose.gcStdFullCountTime)
      push(
        "warn",
        "Standard full counting time not entered",
        "Needed to decay-correct this reading to injection time.",
      );
    if (!state.dose.gcStdEmpty)
      push(
        "err",
        "Standard empty counts missing",
        'Required as the calibration reference for the gamma-camera ratio method — without it, background/residual activity in the "empty" standard vessel cannot be subtracted from the full-standard reading.',
      );
    if (!state.dose.gcStdEmptyCountDate || !state.dose.gcStdEmptyCountTime)
      push(
        "warn",
        "Standard empty counting time not entered",
        "Needed to decay-correct this reading to injection time.",
      );
    if (!state.standard.activity)
      push(
        "err",
        "Standard activity missing",
        "Required to convert the patient/standard count ratio into an activity — enter it once in the Calibration standard section below; it is reused here rather than asked for twice.",
      );
    if (
      c.gcPatFullNet != null &&
      c.gcPatEmptyNet != null &&
      c.gcPatNetCounts != null &&
      c.gcPatNetCounts <= 0
    )
      push(
        "err",
        "Patient net counts (Full − Empty − tubing residual) are zero or negative",
        "This would give a zero or negative administered dose — check for a transposed Full/Empty entry or a counting/background error.",
      );
    if (
      c.gcStdFullNet != null &&
      c.gcStdEmptyNet != null &&
      c.gcStdNetCounts != null &&
      c.gcStdNetCounts <= 0
    )
      push(
        "err",
        "Standard net counts (Std Full − Std Empty) are zero or negative",
        "The calibration ratio cannot be formed — check for a transposed Full/Empty entry or a counting/background error.",
      );
    if (
      state.dose.gcPatFull &&
      state.dose.gcStdFull &&
      c.gcPatFullNet != null &&
      c.gcStdFullNet != null
    )
      push(
        "ok",
        "Gamma-camera full/empty counts entered for both patient and standard",
        "Net dose is computed as a count ratio (each reading individually decay-corrected to injection time from its own counting time), so counter efficiency and imaging geometry cancel — provided every reading used the same camera/geometry.",
      );
  }
  if (c.netDoseBq != null && c.netDoseBq <= 0)
    push(
      "err",
      "Net administered activity is zero or negative",
      "Calculation blocked — check dose assay entries for a transposition or unit error.",
    );
  else if (c.netDoseBq != null)
    push(
      "ok",
      "Net administered activity is positive",
      `${fmtActivity(c.netDoseBq, state.dose.preUnit)} (decay-corrected to injection time)`,
    );

  if (c.halfLifeBio != null) {
    if (c.halfLifeBio < 40 || c.halfLifeBio > 400)
      push(
        "warn",
        "Biological half-life outside the typical 100–120 min range (broad band 40–400 min checked)",
        `Computed t½ ≈ ${c.halfLifeBio.toFixed(0)} min — flag for manual review; may reflect a technical error or genuine severe renal impairment/hyperfiltration.`,
      );
    else
      push(
        "ok",
        "Biological half-life plausible",
        `t½ ≈ ${c.halfLifeBio.toFixed(0)} min`,
      );
  }
  if (c.k != null && c.k <= 0) {
    push(
      "err",
      "Elimination constant k is zero or negative",
      "The fitted decay is non-physical — check that C₂ > C₄ and both concentrations are positive.",
    );
  }

  if (c.GFR_BM_norm != null) {
    if (c.GFR_BM_norm < -1 || c.GFR_BM_norm > 500) {
      push(
        "err",
        "GFR is physically implausible",
        `Computed ${c.GFR_BM_norm.toFixed(1)} mL/min/1.73m² — this magnitude points to a units, calibration, or data-entry error (check the standard’s activity/volume units and the dose ratio) rather than a genuine physiological reading. Calculation blocked from being reported.`,
      );
    } else if (c.GFR_BM_norm < 0 || c.GFR_BM_norm > 250) {
      push(
        "warn",
        "BSA-normalized GFR outside a plausible 0–250 mL/min/1.73m² band",
        `Computed ${c.GFR_BM_norm.toFixed(1)} mL/min/1.73m² — flag for manual review.`,
      );
    }
  }
  if (c.VD != null && c.VDexpected) {
    const lo = c.VDexpected * 0.75,
      hi = c.VDexpected * 1.25;
    if (c.VD < lo || c.VD > hi)
      push(
        "warn",
        "Volume of distribution outside the expected 8×BSA ± 25% range",
        `Computed ${c.VD.toFixed(1)} L vs. expected ≈${c.VDexpected.toFixed(1)} L — possible technical error (BNMS §8.1 QC reference).`,
      );
    else
      push(
        "ok",
        "Volume of distribution within the expected range",
        `${c.VD.toFixed(1)} L (expected ≈${c.VDexpected.toFixed(1)} L)`,
      );
  }

  if (!c.BSA)
    push(
      "err",
      "BSA could not be calculated",
      "Enter patient weight and height.",
    );

  const hasErr = rows.some((r) => r.level === "err");
  const hasWarn = rows.some((r) => r.level === "warn");
  const overall: QCRow["level"] = hasErr ? "err" : hasWarn ? "warn" : "ok";
  return { rows, overall, compute: c };
}
