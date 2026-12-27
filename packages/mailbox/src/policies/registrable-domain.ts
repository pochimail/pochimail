const GENERIC_SECOND_LEVELS = "ac co com edu go gob gouv gov govt gv mil ne net or org".split(" ");
const AU_STATES = "act nsw nt qld sa tas vic wa";
const LOCAL_SUFFIXES: Readonly<Record<string, string>> = {
  au: `asn id ${AU_STATES} ${AU_STATES.split(" ").join(".edu ")}.edu catholic.edu qld.gov sa.gov tas.gov vic.gov wa.gov`,
  br: "jus leg mp",
  fr: "asso avoues cci greta huissier-justice nom prd tm",
  id: "desa my sch web",
  il: "idf k12 muni",
  in: "firm gen ind nic res",
  jp: "ad ed gr lg",
  kr: "pe re",
  nz: "cri geek gen health iwi kiwi maori parliament school",
  th: "in mi",
  uk: "ltd me nhs plc police sch",
  za: "law nom school web",
};

function labelsOf(host: string): string[] {
  return host
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .split(".")
    .filter((label) => label !== "");
}

function suffixLength(labels: readonly string[]): number {
  const [third = "", second = "", last = ""] = ["", "", ...labels].slice(-3);
  if (last.length !== 2) return 1;
  const local = LOCAL_SUFFIXES[last]?.split(" ") ?? [];
  const schoolArea = last === "uk" && second === "sch";
  if (schoolArea || local.includes(`${third}.${second}`)) return 3;
  return GENERIC_SECOND_LEVELS.includes(second) || local.includes(second) ? 2 : 1;
}

export function isPublicSuffix(domain: string): boolean {
  const labels = labelsOf(domain);
  return labels.length > 1 && suffixLength(labels) >= labels.length;
}

export function registrableDomain(address: string): string {
  const labels = labelsOf(address.slice(address.lastIndexOf("@") + 1));
  return labels.slice(-(suffixLength(labels) + 1)).join(".");
}
