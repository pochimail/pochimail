// Guards: a service shown in the wrong level, so that what breaks without the address is missed.
import { describe, expect, it } from "vitest";
import type { ServiceFacts } from "../ports/service-reads.ts";
import { ACCOUNT_1, idOf } from "../testing/samples.ts";
import { serviceLevelOf } from "./service-level.ts";

const bulk: ServiceFacts = {
  domain: "shop.example",
  emails: 12,
  opened: 0,
  allSure: true,
  accountMail: false,
  categories: ["newsletter", "promotion"],
  documents: {},
  years: {},
  months: {},
  firstReceivedAt: "2025-01-01T00:00:00.000Z",
  lastReceivedAt: "2025-12-01T00:00:00.000Z",
  newest: { accountId: ACCOUNT_1, messageId: idOf(1) },
};
const levelOf = (over: Partial<ServiceFacts>) => serviceLevelOf({ ...bulk, ...over });

describe("service level", () => {
  // Guards: a weaker proof winning over a stronger one, which would hide what breaks first.
  it("takes the first matching proof", () => {
    const all = { invoice: 1, contract: 1, id: 1, payslip: 1 };
    expect(levelOf({ accountMail: true, documents: all })).toBe("sign-in");
    expect(levelOf({ documents: all })).toBe("money");
    expect(levelOf({ documents: { invoice: 1, contract: 1, id: 1 } })).toBe("official");
    expect(levelOf({ documents: { invoice: 1, contract: 1 } })).toBe("contracts");
    expect(levelOf({ documents: { invoice: 1 } })).toBe("paid");
    expect(levelOf({ documents: { ticket: 1 } })).toBe("paid");
  });

  // Guards: a public body filed as just mail, or a company with "gov" in its name filed as official.
  it("knows government domains by their suffix", () => {
    for (const domain of [
      "impots.gouv.fr",
      "irs.gov",
      "service.gov.uk",
      "health.vic.gov.au",
      "nta.go.jp",
      "a.lg.jp",
    ])
      expect(levelOf({ domain })).toBe("official");
    for (const domain of ["gov.example", "mygov.fr", "cargo.jp", "go.com"])
      expect(levelOf({ domain })).toBe("mail");
  });

  // Guards: calling something just mail when it may matter: unsure, not bulk, rare or yearly.
  it("says just mail only for sure bulk mail that comes more than once a year", () => {
    expect(levelOf({})).toBe("mail");
    expect(levelOf({ allSure: false })).toBe("look");
    expect(levelOf({ categories: ["newsletter", "transactional"] })).toBe("look");
    expect(levelOf({ emails: 1, lastReceivedAt: bulk.firstReceivedAt })).toBe("look");
    expect(levelOf({ emails: 6, firstReceivedAt: "2020-12-01T00:00:00.000Z" })).toBe("look");
  });

  // Guards: listing people as services.
  it("is not a service when all of its mail is personal", () => {
    expect(levelOf({ categories: ["personal"], documents: { payslip: 1 } })).toBeUndefined();
    expect(levelOf({ categories: ["personal", "newsletter"] })).toBe("look");
  });
});
