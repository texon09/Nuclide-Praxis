import { options, type FieldSpec } from "./form";
export function Field({
  spec,
  value,
  error,
  onChange,
}: {
  spec: FieldSpec;
  value: string;
  error: string;
  onChange: (value: string) => void;
}) {
  const id = "field-" + spec.key;
  const choices = options[spec.unit];
  const type =
    spec.unit === "time" || spec.unit === "date" ? spec.unit : "text";
  const unit =
    spec.unit === "activity" ||
    spec.unit === "volume" ||
    spec.unit === "time-duration"
      ? ""
      : spec.unit;
  const attrs = {
    id,
    value,
    "aria-invalid": !!error,
    "aria-required": spec.required,
    "aria-describedby": error ? id + "-error" : undefined,
  };
  return (
    <div className="field">
      <label htmlFor={id}>
        {spec.label}
        {!choices && unit && type === "text" && (
          <span className="unit"> ({unit})</span>
        )}
        {spec.required && <span aria-hidden> *</span>}
      </label>
      {choices ? (
        <select {...attrs} onChange={(e) => onChange(e.target.value)}>
          {choices.map(([key, label]) => (
            <option value={key} key={key}>
              {label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...attrs}
          type={type}
          inputMode={spec.unit && type === "text" ? "decimal" : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {error && <small id={id + "-error"}>{error}</small>}
    </div>
  );
}
