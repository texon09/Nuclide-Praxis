import type { compute } from "../../lib/gfr/compute";
import { fmtActivity } from "../../lib/gfr/units";
import { METHODS } from "../../lib/gfr/catalog";
import type { GfrState } from "../../lib/gfr/types";
type Result = ReturnType<typeof compute>;
export function format(value: number | null, precision = 2) {
  return value !== null && Number.isFinite(value)
    ? value.toFixed(precision)
    : "—";
}
export function comparisonRows(
  c: Result,
  cmp: GfrState["comparison"],
): [string, string][] {
  if (!cmp.eGFR && !cmp.gatesGFR && !cmp.bmGFROther && !cmp.normalGFR)
    return [];
  const unit = " mL/min/1.73 m²";
  const rows: [string, string][] = [
    [
      "Calculated GFR (" + METHODS[c.method].short + ")",
      format(c.GFR_BM_norm, 1) + unit,
    ],
  ];
  if (cmp.eGFR)
    rows.push([
      "eGFR" + (cmp.eGFRMethod ? " (" + cmp.eGFRMethod + ")" : ""),
      cmp.eGFR + unit,
    ]);
  if (cmp.gatesGFR) rows.push(["Gates GFR", cmp.gatesGFR + unit]);
  if (cmp.bmGFROther)
    rows.push(["BSA corrected GFR (other)", cmp.bmGFROther + unit]);
  if (cmp.normalGFR) rows.push(["Normal GFR (reference)", cmp.normalGFR]);
  if (cmp.notes) rows.push(["Notes", cmp.notes]);
  return rows;
}
export function summary(c: Result, unit: string): [string, string][] {
  return [
    [
      "Net administered activity",
      c.netDoseBq === null ? "—" : fmtActivity(c.netDoseBq, unit),
    ],
    ["Body surface area", format(c.BSA, 3) + " m²"],
    ["Standard net rate at injection", format(c.stdCPM) + " cpm"],
    ["Sample 1 elapsed time", format(c.t1min) + " min"],
    ["Sample 1 concentration", format(c.P1, 5) + " %ID/L"],
    ...(c.method === "twopoint"
      ? ([
          ["Sample 2 elapsed time", format(c.t2min) + " min"],
          ["Sample 2 concentration", format(c.P2, 5) + " %ID/L"],
        ] as [string, string][])
      : []),
  ];
}
export function trail(c: Result): [string, string][] {
  const dose: [string, string][] =
    c.doseMethod === "gammacamera"
      ? [
          ["Patient full at injection", format(c.gcPatFullNet) + " cpm"],
          ["Patient empty at injection", format(c.gcPatEmptyNet) + " cpm"],
          ["Tubing at injection", format(c.gcTubNet) + " cpm"],
          ["Standard full at injection", format(c.gcStdFullNet) + " cpm"],
          ["Standard empty at injection", format(c.gcStdEmptyNet) + " cpm"],
          ["Patient to standard ratio", format(c.gcRatio, 5)],
        ]
      : [
          ["Pre-injection activity at injection", format(c.preBqCorr) + " Bq"],
          ["Residual activity at injection", format(c.resBqCorr) + " Bq"],
          ["Tubing activity at injection", format(c.tubBqCorr) + " Bq"],
        ];
  return [
    ...dose,
    ["Standard activity at injection", format(c.stdActBq) + " Bq"],
    ["Dilution volume", format(c.vstdML) + " mL"],
    ["Sample 1 net count rate", format(c.c1.netCPM) + " cpm"],
    ...((c.method === "twopoint"
      ? [
          ["Sample 2 net count rate", format(c.c2s.netCPM) + " cpm"],
          ["Elimination constant", format(c.k, 6) + " min⁻¹"],
          ["Intercept", format(c.C0, 4) + " %ID/L"],
          ["Biological half-life", format(c.halfLifeBio) + " min"],
          ["Area under the curve", format(c.AUC) + " %ID·min/L"],
          ["Slope-intercept GFR", format(c.GFR_SI) + " mL/min"],
          [
            "Normalised slope-intercept GFR",
            format(c.GFR_SI_norm) + " mL/min/1.73 m²",
          ],
          [
            "Correction coefficients",
            c.coeff
              ? c.coeff.label + " (a=" + c.coeff.a + ", b=" + c.coeff.b + ")"
              : "—",
          ],
          ["Volume of distribution", format(c.VD) + " L"],
        ]
      : [
          ["Apparent volume of distribution", format(c.Vapp1_L) + " L"],
          ["Normalised apparent volume", format(c.Vapp1norm_L) + " L"],
          ...(c.ECV_mL === null
            ? []
            : [["Estimated extracellular volume", format(c.ECV_mL) + " mL"]]),
        ]) as [string, string][]),
  ];
}
