import { t } from "@pochimail/ui/i18n/format.ts";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { describe, expect, it } from "vitest";
import { scanWords } from "./scan-words.ts";

const NOW = 10 * 60_000;
const en: T = (key, values) => t(key, values, { locale: "en" });
const done = (fresh: number, ago = 1000) =>
  scanWords({ kind: "done", at: NOW - ago, fresh }, NOW, "en", en);

describe("scanWords", () => {
  // Guards: a done line that invents "· 0 new" or drops the count of new emails after a check.
  it("says how many emails are new after a check, and only when there are some", () => {
    expect(done(38)).toBe("Checked just now · 38 new");
    expect(done(0)).toBe("Checked just now");
  });

  // Guards: a done line frozen on "just now" while the minute it lasts goes by.
  it("says when the check ended from the real time", () => {
    expect(done(38, 59_000)).toBe("Checked just now · 38 new");
    expect(scanWords({ kind: "done", at: NOW - 120_000, fresh: 0 }, NOW, "en", en)).toBe(
      "Checked 2 min. ago",
    );
  });
});
