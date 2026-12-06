export function bmCoeffFor(mode: string, age: string) {
  if (mode === "adult")
    return {
      a: 0.9908,
      b: 0.001218,
      label: "Adult (Brøchner-Mortensen, 1972)",
    };
  if (mode === "paediatric")
    return {
      a: 1.01,
      b: 0.0017,
      label: "Paediatric (Brøchner-Mortensen et al., 1974)",
    };
  if (mode === "combined")
    return { a: 1.0004, b: 0.00146, label: "BNMS combined mean coefficients" };
  // auto
  const n = parseFloat(age);
  if (isFinite(n) && n < 18)
    return { a: 1.01, b: 0.0017, label: "Paediatric (auto: age < 18)" };
  return {
    a: 0.9908,
    b: 0.001218,
    label: "Adult (auto: age ≥ 18, or age not entered)",
  };
}
