import fields from "../../content/gfr-fields.json";
import { METHODS, TRACERS } from "../../lib/gfr/catalog";
import { ACT_UNITS } from "../../lib/gfr/units";
import type { GfrState } from "../../lib/gfr/types";

export type FieldSpec = (typeof fields.patient)[number];
const asOptions = (values: string[]) => values.map((x) => [x, x]);
export const options: Record<string, string[][]> = {
  method: Object.entries(METHODS).map(([key, m]) => [key, m.label]),
  tracer: Object.entries(TRACERS).map(([key, t]) => [key, t.name]),
  sex: [
    ["", "Unspecified"],
    ["F", "Female"],
    ["M", "Male"],
    ["O", "Other / unspecified"],
  ],
  bsa: [
    ["haycock", "Haycock"],
    ["dubois", "Du Bois"],
    ["mosteller", "Mosteller"],
  ],
  bm: [
    ["auto", "Automatic by age"],
    ["adult", "Adult"],
    ["paediatric", "Paediatric"],
    ["combined", "BNMS combined"],
  ],
  "dose-method": [
    ["calibrator", "Dose calibrator"],
    ["gammacamera", "Gamma-camera full/empty ratio"],
  ],
  "activity-unit": asOptions(["Bq", ...ACT_UNITS]),
  "volume-unit": asOptions(["mL", "L"]),
  "duration-unit": [
    ["sec", "Seconds"],
    ["min", "Minutes"],
  ],
};
export function sections(state: GfrState) {
  const sample = (index: number) =>
    fields.sample.map((f) => ({ ...f, key: "samples." + index + "." + f.key }));
  return [
    {
      id: "method",
      label: "Method",
      fields: [
        ...fields.method,
        ...(state.method === "twopoint"
          ? [
              {
                key: "options.bmCoeff",
                label: "BM coefficient set",
                unit: "bm",
                required: false,
                advanced: true,
              },
            ]
          : []),
      ],
    },
    { id: "patient", label: "Patient", fields: fields.patient },
    {
      id: "tracer",
      label: "Tracer",
      fields: [
        ...fields.tracer,
        ...(state.tracerKey === "other" ? fields.custom : []),
      ],
    },
    {
      id: "dose",
      label: "Dose & standard",
      fields: [
        ...fields.injection,
        {
          key: "dose.method",
          label: "Dose method",
          unit: "dose-method",
          required: false,
          advanced: false,
        },
        ...(state.dose.method === "gammacamera"
          ? fields.gamma
          : fields.calibrator),
        ...fields.standard,
      ],
    },
    {
      id: "sample1",
      label: state.method === "twopoint" ? "Sample 1" : "Plasma sample",
      fields: sample(0),
    },
    ...(state.method === "twopoint"
      ? [{ id: "sample2", label: "Sample 2", fields: sample(1) }]
      : []),
    { id: "comparison", label: "Comparison", fields: fields.comparison },
  ];
}
export function getField(state: GfrState, path: string): string {
  let value: unknown = state;
  for (const key of path.split("."))
    value = (value as Record<string, unknown>)[key];
  return String(value ?? "");
}
export function fieldError(state: GfrState, spec: FieldSpec): string {
  if (spec.key.startsWith("comparison.")) return "";
  const value = getField(state, spec.key).trim();
  if (!value)
    return spec.required ? "Enter " + spec.label.toLowerCase() + "." : "";
  if (options[spec.unit])
    return options[spec.unit].some(([key]) => key === value)
      ? ""
      : "Choose an available option.";
  if (spec.unit === "date") {
    const date = new Date(value + "T00:00:00Z");
    return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
      ? ""
      : "Enter a valid date.";
  }
  if (spec.unit === "time")
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? "" : "Enter a valid time.";
  if (spec.unit) {
    const n = Number(value);
    const positive = spec.required && spec.unit !== "counts";
    if (
      !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
      !Number.isFinite(n) ||
      n < 0 ||
      (positive && n === 0)
    )
      return positive
        ? "Enter a number greater than zero."
        : "Enter a non-negative number.";
  }
  return "";
}
export type FormAction =
  | { type: "replace"; state: GfrState }
  | { type: "field"; path: string; value: string };
export function reducer(state: GfrState, action: FormAction): GfrState {
  if (action.type === "replace") return action.state;
  const next = structuredClone(state);
  const keys = action.path.split(".");
  let target = next as unknown as Record<string, unknown>;
  for (const key of keys.slice(0, -1))
    target = target[key] as Record<string, unknown>;
  target[keys[keys.length - 1]] = action.value;
  return next;
}
