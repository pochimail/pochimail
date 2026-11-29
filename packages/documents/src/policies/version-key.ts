/**
 * The name with what changes between versions taken out: dates, numbers, "v2", "final", "(1)", "copy".
 * Computed from the live provider name and never stored (ADR 0014 addendum).
 */
export function versionKey(name: string): string {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return stem
    .toLowerCase()
    .replace(/\(\d+\)/g, " ")
    .replace(/\b(v|ver|version|rev)[ _-]?\d+\b/g, " ")
    .replace(/\b(final|copy|copie|draft)\b/g, " ")
    .replace(/[0-9]+/g, " ")
    .replace(/[^\p{L}]+/gu, " ")
    .trim();
}
