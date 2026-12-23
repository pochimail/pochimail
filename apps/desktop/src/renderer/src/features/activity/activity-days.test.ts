import { t } from "@pochimail/ui/i18n/format.ts";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { describe, expect, it } from "vitest";
import { dayGroupHeading, dayGroupOf, rowWhen } from "./activity-days.ts";

const en: T = (key, values) => t(key, values, { locale: "en" });
const fr: T = (key, values) => t(key, values, { locale: "fr" });
const ja: T = (key, values) => t(key, values, { locale: "ja" });

const heading = (at: Date, now: Date, locale = "en", tr = en) =>
  dayGroupHeading(dayGroupOf(at, now), locale, tr);

// Guards: an act from just before midnight filed under Today, or one from the last day of last month filed under Earlier this month.
describe("Activity day headings", () => {
  it("splits Today and Yesterday at local midnight", () => {
    const now = new Date(2026, 11, 21, 0, 0, 30);
    expect(heading(new Date(2026, 11, 21, 0, 0, 0), now)).toBe("Today");
    expect(heading(new Date(2026, 11, 20, 23, 59, 59), now)).toBe("Yesterday");
    expect(heading(new Date(2026, 11, 19, 23, 59, 59), now)).toBe("Earlier this month");
  });

  it("files yesterday across a month and a year boundary as Yesterday, older days by month", () => {
    const firstOfYear = new Date(2027, 0, 1, 8, 0, 0);
    expect(heading(new Date(2026, 11, 31, 22, 0, 0), firstOfYear)).toBe("Yesterday");
    expect(heading(new Date(2026, 11, 30, 22, 0, 0), firstOfYear)).toBe("December 2026");
    const second = new Date(2026, 11, 2, 9, 0, 0);
    expect(heading(new Date(2026, 10, 30, 23, 0, 0), second)).toBe("November 2026");
    expect(heading(new Date(2026, 11, 1, 0, 0, 0), second)).toBe("Yesterday");
  });

  it("speaks French and Japanese", () => {
    const now = new Date(2026, 11, 21, 12, 0, 0);
    expect(heading(new Date(2026, 11, 20, 12, 0, 0), now, "fr", fr)).toBe("Hier");
    expect(heading(new Date(2026, 11, 3, 12, 0, 0), now, "fr", fr)).toBe("Plus tôt ce mois-ci");
    expect(heading(new Date(2026, 10, 3, 12, 0, 0), now, "fr", fr)).toBe("novembre 2026");
    expect(heading(new Date(2026, 11, 21, 1, 0, 0), now, "ja", ja)).toBe("今日");
    expect(heading(new Date(2026, 10, 3, 12, 0, 0), now, "ja", ja)).toBe("2026年11月");
  });

  it("shows the time for Today and Yesterday and the date for older rows", () => {
    const now = new Date(2026, 11, 21, 12, 0, 0);
    const today = new Date(2026, 11, 21, 10, 42, 0);
    const older = new Date(2026, 11, 3, 10, 42, 0);
    expect(rowWhen(today, dayGroupOf(today, now), "en-US")).toBe("10:42 AM");
    expect(rowWhen(older, dayGroupOf(older, now), "en-US")).toBe("Dec 3");
    expect(rowWhen(older, dayGroupOf(older, now), "fr")).toBe("3 déc.");
  });
});
