import type { METHODS, TRACERS } from "./catalog";
type Method = keyof typeof METHODS;
type Tracer = keyof typeof TRACERS;
export function blankState() {
  return {
    id: null as string | null,
    savedAt: null as string | null,
    method: "twopoint" as Method, // 'twopoint' | 'single-fleming' | 'single-grefkarp'
    patient: { pid: "", name: "", age: "", sex: "", weight: "", height: "" },
    tracerKey: "tc99m-dtpa" as Tracer,
    customTracerHalfLife: "",
    dose: {
      method: "calibrator", // 'calibrator' (dose-calibrator activity) | 'gammacamera' (full/empty count ratio)
      preActivity: "",
      preUnit: "MBq",
      preDate: "",
      preTime: "",
      residualActivity: "",
      residualUnit: "MBq",
      residualDate: "",
      residualTime: "",
      tubingActivity: "",
      tubingUnit: "MBq",
      injDate: "",
      injTime: "",
      // Gamma-camera full/empty syringe method (patient + standard, each imaged
      // and read individually — every reading has its own counting time, since
      // in practice the four (or five, with tubing residual) readings are taken
      // in sequence rather than simultaneously). Each is decay-corrected from
      // its own counting time back to injection time before the ratio is formed.
      // The standard's activity is NOT re-entered here — it reuses the single
      // "Standard activity" / "Activity reference date/time" entered once in
      // the Calibration standard section below.
      gcPreCountDate: "",
      gcPreCountTime: "",
      gcPatFull: "",
      gcPostCountDate: "",
      gcPostCountTime: "",
      gcPatEmpty: "",
      gcTubCountDate: "",
      gcTubCountTime: "",
      gcTubGross: "",
      gcStdFullCountDate: "",
      gcStdFullCountTime: "",
      gcStdFull: "",
      gcStdEmptyCountDate: "",
      gcStdEmptyCountTime: "",
      gcStdEmpty: "",
      gcBg: "",
      gcDuration: "10",
      gcDurationUnit: "sec",
    },
    standard: {
      activity: "",
      unit: "MBq",
      assayDate: "",
      assayTime: "",
      countDate: "",
      countTime: "",
      vstd: "1000",
      vstdUnit: "mL",
      aliquotVol: "1",
      aliquotVolUnit: "mL",
      grossA: "",
      grossB: "",
      grossC: "",
      grossD: "",
      emptyCounts: "",
      bg: "",
      duration: "1",
    },
    samples: [
      {
        label: "Sample 1 (~2 h)",
        nominalMin: 120,
        drawDate: "",
        drawTime: "",
        countDate: "",
        countTime: "",
        plasmaVolume: "1",
        volUnit: "mL",
        grossA: "",
        grossB: "",
        grossC: "",
        grossD: "",
        bg: "",
        duration: "1",
      },
      {
        label: "Sample 2 (~4 h)",
        nominalMin: 240,
        drawDate: "",
        drawTime: "",
        countDate: "",
        countTime: "",
        plasmaVolume: "1",
        volUnit: "mL",
        grossA: "",
        grossB: "",
        grossC: "",
        grossD: "",
        bg: "",
        duration: "1",
      },
    ],
    options: { bsaFormula: "haycock", bmCoeff: "auto" },
    comparison: {
      eGFR: "",
      eGFRMethod: "",
      gatesGFR: "",
      bmGFROther: "",
      normalGFR: "",
      notes: "",
    },
    currentStep: 0,
  };
}

export type GfrState = ReturnType<typeof blankState>;
export type Sample = GfrState["samples"][number];
