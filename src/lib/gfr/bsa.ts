export function haycockBSA(wKg: number, hCm: number) {
  return 0.024265 * Math.pow(wKg, 0.5378) * Math.pow(hCm, 0.3964);
}
export function duboisBSA(wKg: number, hCm: number) {
  return 0.007184 * Math.pow(wKg, 0.425) * Math.pow(hCm, 0.725);
}
/** Mosteller RD. Simplified calculation of body-surface area. N Engl J Med. 1987;317(17):1098. */
export function mostellerBSA(wKg: number, hCm: number) {
  return Math.sqrt((hCm * wKg) / 3600);
}
export function bsaFor(formula: string, wKg: number, hCm: number) {
  if (formula === "dubois") return duboisBSA(wKg, hCm);
  if (formula === "mosteller") return mostellerBSA(wKg, hCm);
  return haycockBSA(wKg, hCm);
}
export function bsaFormulaLabel(formula: string) {
  if (formula === "dubois") return "Du Bois";
  if (formula === "mosteller") return "Mosteller";
  return "Haycock";
}
