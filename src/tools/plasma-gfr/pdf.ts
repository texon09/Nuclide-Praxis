import site from "../../content/site.json";
import copy from "../../content/gfr.json";
import { METHODS, SINGLE_SAMPLE_ERROR_NOTE } from "../../lib/gfr/catalog";
import type { GfrState } from "../../lib/gfr/types";
import type { runQC } from "../../lib/gfr/qc";
import { comparisonRows, format, summary, trail } from "./results";

export async function generateReport(
  state: GfrState,
  qc: ReturnType<typeof runQC>,
) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  let y = 18;
  const safe = (value: string) =>
    value
      .replaceAll("²", "^2")
      .replaceAll("⁻¹", "^-1")
      .replaceAll("₁", "1")
      .replaceAll("₂", "2")
      .replaceAll("—", "-")
      .replaceAll("–", "-")
      .replaceAll("≈", "~")
      .replaceAll("⁹⁹ᵐ", "99m")
      .replaceAll("⁵¹", "51")
      .replaceAll("¹²⁵", "125");
  function text(value: string, size = 10) {
    doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(safe(value), 174);
    for (const line of lines) {
      if (y > 278) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, 18, y);
      y += size * 0.46;
    }
    y += 2;
  }
  const c = qc.compute;
  text("Nuclide Praxis | Plasma Clearance GFR", 17);
  text(METHODS[state.method].label);
  text(site.disclaimer);
  if (state.method !== "twopoint") {
    text(copy.verify);
    text(SINGLE_SAMPLE_ERROR_NOTE);
  }
  if (qc.overall === "err") text(copy.hold, 14);
  if (state.patient.name) text("Patient: " + state.patient.name);
  if (state.patient.pid) text("Patient ID: " + state.patient.pid);
  text("Absolute GFR: " + format(c.GFR_BM_abs, 1) + " mL/min", 13);
  text(
    "BSA-normalised GFR: " + format(c.GFR_BM_norm, 1) + " mL/min/1.73 m²",
    13,
  );
  for (const [label, value] of [...summary(c, state.dose.preUnit), ...trail(c)])
    text(label + ": " + value);
  const comparison = comparisonRows(c, state.comparison);
  if (comparison.length) {
    text("Comparison with other methods (manually entered)", 14);
    for (const [label, value] of comparison) text(label + ": " + value);
  }
  text("Quality checks", 14);
  for (const row of qc.rows)
    text(row.level.toUpperCase() + " | " + row.title + " — " + row.detail);
  text("Method reference", 14);
  text(METHODS[state.method].reference);
  doc.save("nuclide-praxis-gfr.pdf");
}
