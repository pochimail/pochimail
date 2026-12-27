import type { ServiceFacts } from "../ports/service-reads.ts";

export const SERVICE_LEVELS = [
  "sign-in",
  "money",
  "official",
  "contracts",
  "paid",
  "look",
  "mail",
] as const;

export type ServiceLevel = (typeof SERVICE_LEVELS)[number];

// Matches what follows the first label of a registrable domain: "gouv.fr" in "impots.gouv.fr",
// "vic.gov.au" in "health.vic.gov.au".
const GOVERNMENT_SUFFIX =
  /^([a-z]{2,3}\.)?(gov|gouv|gob|govt)(\.[a-z]{2})?$|^(go|lg)\.jp$|^go\.kr$/;
const BULK_CATEGORIES: ReadonlySet<string> = new Set(["notification", "newsletter", "promotion"]);
const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

const isGovernment = (domain: string) =>
  GOVERNMENT_SUFFIX.test(domain.slice(domain.indexOf(".") + 1));

// Whole years, so leap days do not turn a yearly sender into a more frequent one.
const writesMoreThanYearly = (facts: ServiceFacts) =>
  facts.emails >
  1 + Math.round((Date.parse(facts.lastReceivedAt) - Date.parse(facts.firstReceivedAt)) / YEAR_MS);

// Undefined: only personal email, so these are people and not a service.
export function serviceLevelOf(facts: ServiceFacts): ServiceLevel | undefined {
  if (facts.categories.every((category) => category === "personal")) return undefined;
  const has = (kind: string) => facts.documentKinds.includes(kind);
  if (facts.accountMail) return "sign-in";
  if (has("payslip")) return "money";
  if (has("id") || isGovernment(facts.domain)) return "official";
  if (has("contract")) return "contracts";
  if (has("invoice") || has("ticket")) return "paid";
  const onlyBulk = facts.categories.every((category) => BULK_CATEGORIES.has(category));
  return onlyBulk && facts.allSure && writesMoreThanYearly(facts) ? "mail" : "look";
}
