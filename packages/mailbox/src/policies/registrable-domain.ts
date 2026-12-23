const COUNTRY_SECOND_LEVELS = new Set(["co", "com", "org", "net", "gov", "edu", "ac", "ne", "or"]);

export function registrableDomain(address: string): string {
  const at = address.lastIndexOf("@");
  const labels = (at === -1 ? address : address.slice(at + 1))
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .split(".")
    .filter((label) => label !== "");
  if (labels.length < 2) return labels.join(".");
  const last = labels.at(-1) ?? "";
  const second = labels.at(-2) ?? "";
  const keep = last.length === 2 && COUNTRY_SECOND_LEVELS.has(second) && labels.length >= 3 ? 3 : 2;
  return labels.slice(-keep).join(".");
}
