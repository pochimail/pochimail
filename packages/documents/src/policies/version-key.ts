/**
 * The name with what changes between versions taken out: dates and version markers such as "(1)" or "v2".
 * Other numbers stay, since they can tell two documents apart. Computed from the live provider name and never
 * stored (ADR 0014 addendum).
 */
export function versionKey(name: string): string {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return stem
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\(\d+\)/g, " ")
    .replace(/\b(v|ver|version|rev)[ _-]?\d+\b/g, " ")
    .replace(/\b(final|copy|copie|draft)\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
