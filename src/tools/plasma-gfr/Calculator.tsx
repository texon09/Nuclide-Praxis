import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import site from "../../content/site.json";
import copy from "../../content/gfr.json";
import references from "../../content/references.json";
import { Badge, Button, Callout, Card } from "../../components/ui";
import {
  METHODS,
  TRACERS,
  SINGLE_SAMPLE_ERROR_NOTE,
} from "../../lib/gfr/catalog";
import { runQC, type QCRow } from "../../lib/gfr/qc";
import { blankState, type GfrState } from "../../lib/gfr/types";
import { Field } from "./Field";
import { fieldError, getField, reducer, sections } from "./form";
import { PlasmaChart } from "./PlasmaChart";
import { comparisonRows, format, summary, trail } from "./results";
import {
  readSaved,
  writeSaved,
  clearSaved,
  downloadJson,
  importJson,
  hydrate,
  type SavedRecord,
} from "./storage";
import { generateReport } from "./pdf";
import "./calculator.css";

const status = { err: "✕ Error", warn: "⚠ Warning", ok: "✓ Pass" };
const rank = { err: 0, warn: 1, ok: 2 };
function Checks({ rows }: { rows: QCRow[] }) {
  return (
    <ul className="checks">
      {[...rows]
        .sort((a, b) => rank[a.level] - rank[b.level])
        .map((row, i) => (
          <li key={i}>
            <Badge tone={row.level}>{status[row.level]}</Badge>
            <strong>{row.title}</strong>
            <p>{row.detail}</p>
          </li>
        ))}
    </ul>
  );
}
function Table({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="result-table">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function Calculator() {
  const [state, dispatch] = useReducer(reducer, undefined, blankState);
  const [evaluated, setEvaluated] = useState(state);
  const [live, setLive] = useState(true);
  const [attempted, setAttempted] = useState(false);
  const [tab, setTab] = useState(0);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedRecord[]>(() => {
    try {
      return readSaved();
    } catch {
      return [];
    }
  });
  const [savedId, setSavedId] = useState<string>();
  const resultRef = useRef<HTMLElement>(null);
  const errorsRef = useRef<HTMLElement>(null);
  const focusTarget = useRef<"errors" | "result">("result");
  const fileRef = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const [focusRequest, setFocusRequest] = useState(0);
  const specs = useMemo(() => sections(state), [state]);
  const errors = useMemo(
    () =>
      Object.fromEntries(
        specs.flatMap((section) =>
          section.fields.map((spec) => [spec.key, fieldError(state, spec)]),
        ),
      ),
    [specs, state],
  );
  const invalid = Object.values(errors).some(Boolean);
  const qc = useMemo(() => runQC(evaluated), [evaluated]);
  const current = evaluated === state;
  const c = qc.compute;
  const ready =
    current &&
    !invalid &&
    c.GFR_BM_abs !== null &&
    Number.isFinite(c.GFR_BM_abs) &&
    c.GFR_BM_norm !== null &&
    Number.isFinite(c.GFR_BM_norm) &&
    (state.method === "twopoint" ||
      (c.single_GFR_norm !== null && Number.isFinite(c.single_GFR_norm)));
  const comparison = ready ? comparisonRows(c, state.comparison) : [];
  const block = current && qc.overall === "err";
  const waiting = !current || (!attempted && !ready);
  const label = waiting
    ? "Awaiting inputs"
    : block || invalid
      ? "✕ Error"
      : ready
        ? status[qc.overall]
        : "✕ Result unavailable";

  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => setEvaluated(state), 250);
    return () => clearTimeout(timer);
  }, [state, live]);
  useEffect(() => {
    if (!focusRequest) return;
    const target =
      focusTarget.current === "errors" ? errorsRef.current : resultRef.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [focusRequest]);

  function calculate() {
    focusTarget.current = invalid ? "errors" : "result";
    setAttempted(true);
    setEvaluated(state);
    setTab(0);
    setFocusRequest((n) => n + 1);
  }
  function replace(next: GfrState) {
    sequence.current++;
    dispatch({ type: "replace", state: next });
    setEvaluated(next);
    setAttempted(false);
  }
  function jump(id: string) {
    const detail = document.getElementById(
      "step-" + id,
    ) as HTMLDetailsElement | null;
    if (detail) {
      detail.open = true;
      detail.querySelector("summary")?.focus({ preventScroll: true });
      detail.scrollIntoView({ block: "start" });
    }
  }
  function focusField(key: string) {
    const field = document.getElementById("field-" + key);
    if (!field) return;
    for (
      let container = field.parentElement;
      container;
      container = container.parentElement
    ) {
      if (container instanceof HTMLDetailsElement) container.open = true;
    }
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center" });
  }
  function save() {
    try {
      const id = savedId ?? crypto.randomUUID();
      const record = { id, savedAt: new Date().toISOString(), state };
      const next = [record, ...readSaved().filter((r) => r.id !== id)].slice(
        0,
        50,
      );
      writeSaved(next);
      setSavedId(id);
      setSaved(next);
      setToast("Saved on this browser.");
    } catch {
      setToast(
        "Saving is unavailable in this browser. Export JSON to keep a copy.",
      );
    }
  }
  function removeSaved(id?: string) {
    try {
      const next = id ? readSaved().filter((r) => r.id !== id) : [];
      if (id) writeSaved(next);
      else clearSaved();
      if (!id || id === savedId) setSavedId(undefined);
      setSaved(next);
      setToast(
        id ? "Saved calculation deleted." : "All saved calculations cleared.",
      );
    } catch {
      setToast("The saved calculations could not be deleted.");
    }
  }
  async function pdf() {
    setBusy(true);
    try {
      await generateReport(state, qc);
      setToast("PDF report downloaded.");
    } catch {
      setToast("Could not generate the PDF report.");
    } finally {
      setBusy(false);
    }
  }
  async function loadFile(file: File) {
    const request = ++sequence.current;
    try {
      const imported = await importJson(file);
      if (request !== sequence.current) return;
      replace(imported);
      setSavedId(undefined);
      setToast("Calculation imported.");
    } catch (error) {
      if (request === sequence.current)
        setToast(
          error instanceof SyntaxError
            ? "The selected file is invalid JSON."
            : error instanceof Error
              ? error.message
              : "Could not import the calculation.",
        );
    }
  }

  return (
    <article className="calculator">
      <header className="calc-header">
        <p className="eyebrow">Nuclear medicine</p>
        <h1>Plasma Clearance GFR</h1>
        <p>{site.toolDescription}</p>
      </header>
      <Callout>{site.disclaimer}</Callout>
      <div
        className="tabs no-print"
        role="tablist"
        aria-label="Calculator sections"
      >
        {copy.tabs.map((text, index) => (
          <Button
            key={text}
            id={"gfr-tab-" + index}
            role="tab"
            aria-selected={tab === index}
            aria-controls="gfr-panel"
            tabIndex={tab === index ? 0 : -1}
            onClick={() => setTab(index)}
            onKeyDown={(e) => {
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? copy.tabs.length - 1
                    : e.key === "ArrowLeft"
                      ? (index + copy.tabs.length - 1) % copy.tabs.length
                      : e.key === "ArrowRight"
                        ? (index + 1) % copy.tabs.length
                        : null;
              if (next !== null) {
                e.preventDefault();
                setTab(next);
                document.getElementById("gfr-tab-" + next)?.focus();
              }
            }}
          >
            {text}
          </Button>
        ))}
      </div>
      <div id="gfr-panel" role="tabpanel" aria-labelledby={"gfr-tab-" + tab}>
        {tab === 1 && (
          <Card>
            <h2>Intended use &amp; limitations</h2>
            <p>{site.disclaimer}</p>
            <p>{copy.verify}</p>
            <p>{SINGLE_SAMPLE_ERROR_NOTE}</p>
            <h2>Recommended methodology</h2>
            {copy.background.map((x) => (
              <p key={x}>{x}</p>
            ))}
            <h2>Formulas used</h2>
            <ol>
              {copy.method.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
            <ul className="formulas">
              {copy.formulas.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Card>
        )}
        {tab === 2 && (
          <Card>
            <h2>Quality checks</h2>
            {current ? (
              <Checks rows={qc.rows} />
            ) : (
              <p>Calculate GFR to update the checks.</p>
            )}
            {current && block && <Callout tone="err">{copy.hold}</Callout>}
          </Card>
        )}
        {tab === 3 && (
          <Card>
            <h2>References</h2>
            <ol className="references">
              {references.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </Card>
        )}
        <div hidden={tab !== 0} className="calc-layout">
          <form
            id="gfr-study"
            className="calc-form no-print"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              calculate();
            }}
          >
            <div className="form-toolbar">
              <h2>Study data</h2>
              <label>
                <input
                  type="checkbox"
                  checked={live}
                  onChange={(e) => setLive(e.target.checked)}
                />{" "}
                Live preview
              </label>
            </div>
            {attempted && invalid && (
              <section
                className="validation-summary"
                ref={errorsRef}
                tabIndex={-1}
                aria-labelledby="validation-title"
              >
                <h3 id="validation-title">
                  Check these fields before calculating
                </h3>
                <ul>
                  {specs.flatMap(({ label, fields }) =>
                    fields
                      .filter(({ key }) => errors[key])
                      .map(({ key }) => (
                        <li key={key}>
                          <a
                            href={"#field-" + key}
                            onClick={(event) => {
                              event.preventDefault();
                              focusField(key);
                            }}
                          >
                            {label}: {errors[key]}
                          </a>
                        </li>
                      )),
                  )}
                </ul>
              </section>
            )}
            <nav className="stepper" aria-label="Form progress">
              {specs.map((section) => {
                const missing = section.fields.some((f) => errors[f.key]);
                return (
                  <Button key={section.id} onClick={() => jump(section.id)}>
                    <span aria-hidden>
                      {missing ? (attempted ? "!" : "○") : "✓"}
                    </span>
                    {section.label}
                    <span className="sr-only">
                      {missing ? " incomplete" : " complete"}
                    </span>
                  </Button>
                );
              })}
            </nav>
            {[
              { label: "Study setup", ids: ["method", "patient", "tracer"] },
              { label: "Dose and calibration", ids: ["dose"] },
              { label: "Samples", ids: ["sample1", "sample2"] },
              { label: "Optional", ids: ["comparison"] },
            ].map(({ label, ids }) => (
              <section className="study-group" key={label} aria-label={label}>
                <h3>{label}</h3>
                {specs
                  .filter(({ id }) => ids.includes(id))
                  .map((section) => {
                    const renderField = (
                      f: (typeof section.fields)[number],
                    ) => (
                      <Field
                        key={f.key}
                        spec={f}
                        value={getField(state, f.key)}
                        error={attempted ? errors[f.key] : ""}
                        onChange={(value) =>
                          dispatch({ type: "field", path: f.key, value })
                        }
                      />
                    );
                    const missing = section.fields.some((f) => errors[f.key]);
                    return (
                      <details
                        className="section"
                        key={section.id}
                        id={"step-" + section.id}
                        open={section.id === "method" || (attempted && missing)}
                      >
                        <summary>
                          <span>{section.label}</span>
                          {attempted && missing && (
                            <span className="section-error">
                              Needs attention
                            </span>
                          )}
                        </summary>
                        {section.id === "method" && (
                          <p>{METHODS[state.method].note}</p>
                        )}
                        {section.id === "method" &&
                          state.method !== "twopoint" && (
                            <Callout>
                              {SINGLE_SAMPLE_ERROR_NOTE} {copy.verify}
                            </Callout>
                          )}
                        {section.id === "tracer" && (
                          <p>{TRACERS[state.tracerKey].note}</p>
                        )}
                        {section.id === "dose" &&
                          state.dose.method === "gammacamera" && (
                            <p>{copy.gamma}</p>
                          )}
                        {section.id === "dose" ? (
                          [
                            {
                              label: "Injection",
                              matches: (key: string) =>
                                key.startsWith("dose.inj"),
                            },
                            {
                              label: "Dose assay",
                              matches: (key: string) =>
                                key.startsWith("dose.") &&
                                !key.startsWith("dose.inj"),
                            },
                            {
                              label: "Calibration standard",
                              matches: (key: string) =>
                                key.startsWith("standard."),
                            },
                          ].map(({ label, matches }) => (
                            <fieldset className="measurement-group" key={label}>
                              <legend>{label}</legend>
                              <div className="fields">
                                {section.fields
                                  .filter((f) => !f.advanced && matches(f.key))
                                  .map(renderField)}
                              </div>
                            </fieldset>
                          ))
                        ) : (
                          <div className="fields">
                            {section.fields
                              .filter((f) => !f.advanced)
                              .map(renderField)}
                          </div>
                        )}
                        {section.fields.some((f) => f.advanced) && (
                          <details
                            className="advanced"
                            open={
                              (attempted &&
                                section.fields.some(
                                  (f) => f.advanced && errors[f.key],
                                )) ||
                              undefined
                            }
                          >
                            <summary>Advanced</summary>
                            <div className="fields">
                              {section.fields
                                .filter((f) => f.advanced)
                                .map(renderField)}
                            </div>
                          </details>
                        )}
                        {section.id === "dose" &&
                          current &&
                          c.stdReplicates.cv !== null && (
                            <p>
                              Standard replicate CV:{" "}
                              {format(c.stdReplicates.cv)}%
                            </p>
                          )}
                        {(section.id === "sample1" ||
                          section.id === "sample2") &&
                          current && (
                            <p>
                              Replicate CV:{" "}
                              {format(
                                section.id === "sample1" ? c.c1.cv : c.c2s.cv,
                              )}
                              %
                            </p>
                          )}
                      </details>
                    );
                  })}
              </section>
            ))}
            <details className="saved-drawer">
              <summary>
                Saved calculations{saved.length > 0 && ` (${saved.length})`}
              </summary>
              <p>{copy.storage}</p>
              <div className="actions">
                <Button onClick={save}>Save calculation</Button>
                <Button onClick={() => fileRef.current?.click()}>
                  Import JSON
                </Button>
                <Button
                  disabled={!saved.length}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Delete all saved calculations from this browser?",
                      )
                    )
                      removeSaved();
                  }}
                >
                  Clear all saved data
                </Button>
              </div>
              <input
                type="file"
                ref={fileRef}
                hidden
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void loadFile(file);
                }}
              />
              {saved.length > 0 && (
                <ul className="saved-list">
                  {saved.map((record) => (
                    <li key={record.id}>
                      <span>{new Date(record.savedAt).toLocaleString()}</span>
                      <Button
                        onClick={() => {
                          try {
                            replace(hydrate(record.state));
                            setSavedId(record.id);
                            setToast("Saved calculation loaded.");
                          } catch {
                            setToast(
                              "This saved calculation could not be loaded.",
                            );
                          }
                        }}
                      >
                        Load
                      </Button>
                      <Button onClick={() => removeSaved(record.id)}>
                        Delete
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </form>
          <section
            className="result card"
            ref={resultRef}
            tabIndex={-1}
            aria-labelledby="result-title"
          >
            <div className="result-head">
              <h2 id="result-title">Results</h2>
              <span role="status">
                <Badge
                  tone={waiting ? "" : block || invalid ? "err" : qc.overall}
                >
                  {label}
                </Badge>
              </span>
            </div>
            <div aria-live="polite" aria-atomic="true">
              {block && (
                <Callout tone="err">
                  <strong>{copy.hold}</strong>
                </Callout>
              )}
              {attempted && invalid && (
                <p className="error-text">
                  Review the highlighted fields before calculating again.
                </p>
              )}
              {!waiting && !ready && !invalid && (
                <p>
                  These entries did not produce a finite GFR. Review the quality
                  checks.
                </p>
              )}
              <div className="metrics">
                <div>
                  <span>Absolute GFR</span>
                  <strong>{ready ? format(c.GFR_BM_abs, 1) : "—"}</strong>
                  <small>mL/min</small>
                </div>
                <div>
                  <span>BSA-normalised GFR</span>
                  <strong>{ready ? format(c.GFR_BM_norm, 1) : "—"}</strong>
                  <small>mL/min/1.73 m²</small>
                </div>
              </div>
            </div>
            <div className="actions result-actions no-print">
              <Button
                className="primary result-calculate"
                form="gfr-study"
                type="submit"
              >
                Calculate GFR
              </Button>
              <Button
                onClick={() => {
                  replace(blankState());
                  setSavedId(undefined);
                  setToast("Form reset.");
                }}
              >
                Reset
              </Button>
              <Button onClick={() => downloadJson(state)}>Export JSON</Button>
              <Button disabled={!ready || busy} onClick={() => void pdf()}>
                {busy ? "Preparing PDF…" : "PDF report"}
              </Button>
            </div>
            {ready && (
              <details>
                <summary>Calculation summary</summary>
                <Table rows={summary(c, state.dose.preUnit)} />
              </details>
            )}
            {ready && (
              <details>
                <summary>Calculation trail</summary>
                <Table rows={trail(c)} />
              </details>
            )}
            {ready && <PlasmaChart c={c} />}
            {comparison.length > 0 && (
              <details>
                <summary>
                  Comparison with other methods (manually entered)
                </summary>
                <Table rows={comparison} />
              </details>
            )}
            {current && (attempted || ready) && (
              <details open={block || undefined}>
                <summary>Quality checks</summary>
                <Checks rows={qc.rows} />
              </details>
            )}
            <p role="status" className="toast">
              {toast}
            </p>
          </section>
        </div>
        {tab === 0 && (
          <div className="mobile-bar no-print">
            <div>
              <strong>
                {block
                  ? copy.hold
                  : ready
                    ? format(c.GFR_BM_norm, 1) + " mL/min/1.73 m²"
                    : "GFR —"}
              </strong>
              <span>{label}</span>
            </div>
            <Button className="primary" form="gfr-study" type="submit">
              Calculate GFR
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
