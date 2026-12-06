import { blankState, type GfrState } from "../../lib/gfr/types";
import { sections, fieldError } from "./form";
const key = "nuclide-praxis-saved";
export type SavedRecord = { id: string; savedAt: string; state: GfrState };
export function hydrate(raw: unknown): GfrState {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("method" in raw || "dose" in raw || "patient" in raw)
  )
    throw new Error("Choose a Nuclide Praxis calculation file.");
  function merge(defaults: unknown, value: unknown): unknown {
    if (Array.isArray(defaults))
      return defaults.map((item, i) =>
        merge(item, Array.isArray(value) ? value[i] : undefined),
      );
    if (defaults && typeof defaults === "object") {
      const input =
        value && typeof value === "object"
          ? (value as Record<string, unknown>)
          : {};
      return Object.fromEntries(
        Object.entries(defaults).map(([name, item]) => [
          name,
          merge(item, input[name]),
        ]),
      );
    }
    return typeof defaults === typeof value ? value : defaults;
  }
  const state = merge(blankState(), raw) as GfrState;
  for (const { fields } of sections(state)) {
    for (const spec of fields) {
      if (
        [
          "method",
          "tracerKey",
          "dose.method",
          "options.bmCoeff",
          "options.bsaFormula",
        ].includes(spec.key) &&
        fieldError(state, spec)
      )
        throw new Error(
          "Unsupported " + spec.label + " in this calculation file.",
        );
    }
  }
  return state;
}
export function readSaved(): SavedRecord[] {
  const items: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.savedAt === "string" &&
        item.state,
    )
    .slice(0, 50);
}
export function writeSaved(items: SavedRecord[]) {
  localStorage.setItem(key, JSON.stringify(items.slice(0, 50)));
}
export function clearSaved() {
  localStorage.removeItem(key);
}
export function downloadJson(state: GfrState) {
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          { type: "nuclide-praxis-gfr", version: 1, state },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "nuclide-praxis-gfr.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importJson(file: File) {
  if (file.size > 1024 * 1024)
    throw new Error("Choose a JSON calculation file under 1 MB.");
  const data = JSON.parse(await file.text());
  return hydrate(data?.state ?? data);
}
