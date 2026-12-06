import { expect, it } from "vitest";
import { compute } from "../../lib/gfr/compute";
import { blankState } from "../../lib/gfr/types";
import { fieldError, options, sections } from "./form";
import { comparisonRows } from "./results";
import { hydrate } from "./storage";

it("preserves the original comparison units and accepts a reference range", () => {
  const state = blankState();
  state.comparison.gatesGFR = "82";
  state.comparison.normalGFR = "90–120";
  const comparison = sections(state).find(({ id }) => id === "comparison")!;
  expect(
    comparison.fields.every((field) => fieldError(state, field) === ""),
  ).toBe(true);
  expect(comparisonRows(compute(state), state.comparison).slice(1)).toEqual([
    ["Gates GFR", "82 mL/min/1.73 m²"],
    ["Normal GFR (reference)", "90–120"],
  ]);
});

it("keeps the source's Other / unspecified option in saved studies", () => {
  const state = blankState();
  state.patient.sex = "O";
  expect(options.sex).toContainEqual(["O", "Other / unspecified"]);
  expect(hydrate(state).patient.sex).toBe("O");
});

it("rejects an unsupported BM mode rather than substituting a source preset", () => {
  const state = blankState();
  state.options.bmCoeff = "custom";
  expect(() => hydrate(state)).toThrow("Unsupported BM coefficient set");
});
