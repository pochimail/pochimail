import { t } from "@pochimail/ui/i18n/format.ts";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { describe, expect, it } from "vitest";
import { scanWords } from "./scan-words.ts";

const NOW = 10 * 60_000;
const en: T = (key, values) => t(key, values, { locale: "en" });
const checked = (ago: number) => scanWords({ kind: "checked", at: NOW - ago }, NOW, "en", en);

describe("scanWords", () => {
  // Guards: a line frozen on "just now" while time goes by.
  it("says when the check ended from the real time", () => {
    expect(checked(59_000)).toBe("Checked just now");
    expect(checked(120_000)).toBe("Checked 2 min. ago");
  });
});
