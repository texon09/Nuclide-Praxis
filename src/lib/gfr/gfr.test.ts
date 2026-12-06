import { describe, expect, it } from "vitest";
import { haycockBSA, duboisBSA, mostellerBSA } from "./bsa";
import { decayCorrectToRef, minutesBetween } from "./decay";
import { multiStats } from "./stats";
import { compute } from "./compute";
import { runQC } from "./qc";
import { blankState, type GfrState } from "./types";

function base() {
  const state = blankState();
  state.options.bsaFormula = "mosteller";
  Object.assign(state.patient, { weight: "62.28", height: "173", age: "36" });
  Object.assign(state.dose, {
    injDate: "2026-01-14",
    injTime: "08:00",
    preActivity: "100",
    preDate: "2026-01-14",
    preTime: "08:00",
  });
  Object.assign(state.standard, {
    activity: "100",
    grossA: "1000",
    assayDate: "2026-01-14",
    assayTime: "08:00",
    countDate: "2026-01-14",
    countTime: "13:00",
  });
  Object.assign(state.samples[0], {
    drawDate: "2026-01-14",
    drawTime: "10:00",
    countDate: "2026-01-14",
    countTime: "13:00",
    grossA: "50",
  });
  Object.assign(state.samples[1], {
    drawDate: "2026-01-14",
    drawTime: "12:00",
    countDate: "2026-01-14",
    countTime: "13:00",
    grossA: "25",
  });
  return state;
}
function gamma() {
  const s = base();
  s.tracerKey = "other";
  s.customTracerHalfLife = "60";
  Object.assign(s.dose, {
    method: "gammacamera",
    gcPatFull: "120",
    gcPatEmpty: "10",
    gcStdFull: "30",
    gcStdEmpty: "5",
    gcTubGross: "5",
    gcDuration: "1",
    gcDurationUnit: "min",
    gcPreCountDate: "2026-01-14",
    gcPreCountTime: "08:00",
    gcPostCountDate: "2026-01-14",
    gcPostCountTime: "09:00",
    gcStdFullCountDate: "2026-01-14",
    gcStdFullCountTime: "10:00",
    gcStdEmptyCountDate: "2026-01-14",
    gcStdEmptyCountTime: "11:00",
    gcTubCountDate: "2026-01-14",
    gcTubCountTime: "09:00",
  });
  return s;
}
describe("Hand-calculated GFR cases", () => {
  it("fits two points then applies the adult BM correction", () => {
    // P1 = 100(50/1000) = 5; P2 = 2.5. k = ln(2)/120; C0 = 10.
    // SI = 100000k/10 = 57.762265. BSA = sqrt(173*62.28/3600) = 1.73.
    // 0.9908(57.762265) - 0.001218(57.762265²) = 53.167020.
    const c = compute(base());
    expect(c.P1).toBeCloseTo(5, 10);
    expect(c.P2).toBeCloseTo(2.5, 10);
    expect(c.GFR_SI).toBeCloseTo(57.76226505, 7);
    expect(c.GFR_BM_norm).toBeCloseTo(53.16702047, 7);
    expect(c.GFR_BM_abs).toBeCloseTo(53.16702047, 7);
  });
  it("selects the paediatric BM correction based on age", () => {
    // 1.01(57.762265) - 0.0017(57.762265²) = 52.667873.
    const s = base();
    s.patient.age = "17";
    expect(compute(s).GFR_BM_norm).toBeCloseTo(52.66787295, 7);
  });
  it("calculates Haycock BSA", () => {
    // 0.024265 * 70^0.5378 * 175^0.3964 = 1.84677635.
    expect(haycockBSA(70, 175)).toBeCloseTo(1.84677635, 7);
  });
  it("calculates Du Bois BSA", () => {
    // 0.007184 * 70^0.425 * 175^0.725 = 1.84814302.
    expect(duboisBSA(70, 175)).toBeCloseTo(1.84814302, 7);
  });
  it("calculates Mosteller BSA", () => {
    // sqrt(180 * 80 / 3600) = sqrt(4) = 2.
    expect(mostellerBSA(80, 180)).toBe(2);
  });
  it("corrects counts across midnight", () => {
    // 23:30 to 01:30 is 120 min. Back-correcting 25 across two half-lives gives 100.
    const measured = new Date("2026-01-15T01:30:00Z"),
      reference = new Date("2026-01-14T23:30:00Z");
    expect(minutesBetween(reference, measured)).toBe(120);
    expect(decayCorrectToRef(25, measured, reference, 60)).toBeCloseTo(100, 8);
  });
  it("decay-corrects each gamma-camera measurement independently", () => {
    // Patient net = 120 - 10*2 - 5*2 = 90. Standard net = 30*4 - 5*8 = 80.
    // Ratio 90/80 = 1.125, times 100 MBq = 112.5 MBq.
    const c = compute(gamma());
    expect(c.gcPatNetCounts).toBeCloseTo(90);
    expect(c.gcStdNetCounts).toBeCloseTo(80);
    expect(c.netDoseBq).toBeCloseTo(112500000);
  });
  it("calculates Fleming GFR", () => {
    // Vapp = 100/5 = 20 L. BSA = 1.73, t = 120.
    // (-11297 - 4883*1.73 - 41.9*120 + (5862+1282*1.73+15.5*120)*ln(20))/120 = 41.704745.
    const s = base();
    s.method = "single-fleming";
    expect(compute(s).GFR_BM_norm).toBeCloseTo(41.70474497, 7);
  });
  it("calculates Gref and Karp GFR", () => {
    // ECV = 8116.6*1.73 - 28.2 = 14013.518 mL. Vapp = 20000 mL.
    // -ln(14013.518/20000) * 14013.518/1440 * (1.73/1.73) = 3.46162932.
    const s = base();
    s.method = "single-grefkarp";
    Object.assign(s.samples[0], {
      drawDate: "2026-01-15",
      drawTime: "08:00",
      countDate: "2026-01-15",
      countTime: "09:00",
    });
    Object.assign(s.standard, { countDate: "2026-01-15", countTime: "09:00" });
    expect(compute(s).GFR_BM_abs).toBeCloseTo(3.46162932, 7);
  });
  it("uses the sample variance for replicate CV", () => {
    // Mean = 100; sample variance = (100+0+100)/2 = 100; CV = 10/100*100 = 10%.
    expect(multiStats(["90", "100", "110", ""])).toEqual({
      mean: 100,
      sd: 10,
      cv: 10,
      n: 3,
      has: true,
    });
  });
});
const blockers: [string, (s: GfrState) => void, boolean?][] = [
  [
    "Custom tracer half-life missing",
    (s) => {
      s.tracerKey = "other";
    },
  ],
  [
    "Injection date/time missing",
    (s) => {
      s.dose.injTime = "";
    },
  ],
  [
    "Sample 1 draw time missing",
    (s) => {
      s.samples[0].drawTime = "";
    },
  ],
  [
    "Sample 2 draw time missing",
    (s) => {
      s.samples[1].drawTime = "";
    },
  ],
  [
    "Sample 1 drawn before injection",
    (s) => {
      s.samples[0].drawTime = "07:00";
    },
  ],
  [
    "Sample 1 counted before it was drawn",
    (s) => {
      s.samples[0].countTime = "09:30";
    },
  ],
  [
    "Sample 2 drawn before injection",
    (s) => {
      s.samples[1].drawTime = "07:00";
    },
  ],
  [
    "Sample 2 is not after Sample 1",
    (s) => {
      s.samples[1].drawTime = "10:00";
    },
  ],
  [
    "Sample 2 counted before it was drawn",
    (s) => {
      s.samples[1].countTime = "11:00";
    },
  ],
  [
    "Sample 1 drawn too early",
    (s) => {
      s.samples[0].drawTime = "09:54";
    },
  ],
  [
    "QC WARNING: 4-hour plasma activity",
    (s) => {
      s.samples[1].grossA = "50";
    },
  ],
  [
    "Sample time far outside the validated",
    (s) => {
      s.method = "single-fleming";
      s.samples[0].drawTime = "09:44";
    },
  ],
  [
    "Standard gross counts missing",
    (s) => {
      s.standard.grossA = "";
    },
  ],
  [
    "Standard: net count rate is zero or negative",
    (s) => {
      s.standard.bg = "1000";
    },
  ],
  [
    "Sample 1: background-corrected count is zero or negative",
    (s) => {
      s.samples[0].bg = "50";
    },
  ],
  [
    "Sample 2: background-corrected count is zero or negative",
    (s) => {
      s.samples[1].bg = "25";
    },
  ],
  [
    "Pre-injection activity missing",
    (s) => {
      s.dose.preActivity = "";
    },
  ],
  [
    "Residual activity ≥ pre-injection activity",
    (s) => {
      s.dose.residualActivity = "100";
    },
  ],
  [
    "Patient full-syringe (pre-injection) counts missing",
    (s) => {
      s.dose.gcPatFull = "";
    },
    true,
  ],
  [
    "Patient empty-syringe (post-injection residual) counts missing",
    (s) => {
      s.dose.gcPatEmpty = "";
    },
    true,
  ],
  [
    "Standard full counts missing",
    (s) => {
      s.dose.gcStdFull = "";
    },
    true,
  ],
  [
    "Standard empty counts missing",
    (s) => {
      s.dose.gcStdEmpty = "";
    },
    true,
  ],
  [
    "Standard activity missing",
    (s) => {
      s.standard.activity = "";
    },
    true,
  ],
  [
    "Patient net counts (Full − Empty − tubing residual) are zero or negative",
    (s) => {
      s.dose.gcPatFull = "20";
    },
    true,
  ],
  [
    "Standard net counts (Std Full − Std Empty) are zero or negative",
    (s) => {
      s.dose.gcStdFull = "9";
    },
    true,
  ],
  [
    "Net administered activity is zero or negative",
    (s) => {
      s.dose.tubingActivity = "100";
    },
  ],
  [
    "Elimination constant k is zero or negative",
    (s) => {
      s.samples[1].grossA = "50";
    },
  ],
  [
    "GFR is physically implausible",
    (s) => {
      s.standard.activity = "1";
    },
  ],
  [
    "BSA could not be calculated",
    (s) => {
      s.patient.weight = "";
    },
  ],
];
describe("Original blocking quality checks", () => {
  it.each(blockers)("%s", (title, change, camera) => {
    const s = camera ? gamma() : base();
    change(s);
    const q = runQC(s);
    expect(q.overall).toBe("err");
    expect(
      q.rows.some((r) => r.level === "err" && r.title.startsWith(title)),
    ).toBe(true);
  });
});
