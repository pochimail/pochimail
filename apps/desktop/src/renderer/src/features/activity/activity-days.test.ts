import { t } from "@pochimail/ui/i18n/format.ts";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { describe, expect, it } from "vitest";
import { dayGroupHeading, dayGroupOf, groupByDay } from "./activity-days.ts";

const en: T = (key, values) => t(key, values, { locale: "en" });
const fr: T = (key, values) => t(key, values, { locale: "fr" });
const ja: T = (key, values) => t(key, values, { locale: "ja" });

const heading = (at: Date, now: Date, locale = "en", tr = en) =>
  dayGroupHeading(dayGroupOf(at, now), locale, now, tr);

// Guards: an act from just before midnight filed under Today, or two different days under one heading.
describe("Activity day headings", () => {
  it("splits Today, Yesterday and earlier days at local midnight", () => {
    const now = new Date(2026, 11, 21, 0, 0, 30);
    expect(heading(new Date(2026, 11, 21, 0, 0, 0), now)).toBe("Today");
    expect(heading(new Date(2026, 11, 20, 23, 59, 59), now)).toBe("Yesterday");
    expect(heading(new Date(2026, 11, 19, 23, 59, 59), now)).toBe("Dec 19");
  });

  it("shows the year only for another year", () => {
    const firstOfYear = new Date(2027, 0, 1, 8, 0, 0);
    expect(heading(new Date(2026, 11, 31, 22, 0, 0), firstOfYear)).toBe("Yesterday");
    expect(heading(new Date(2026, 11, 30, 22, 0, 0), firstOfYear)).toBe("Dec 30, 2026");
  });

  it("speaks French and Japanese", () => {
    const now = new Date(2026, 11, 21, 12, 0, 0);
    expect(heading(new Date(2026, 11, 20, 12, 0, 0), now, "fr", fr)).toBe("Hier");
    expect(heading(new Date(2026, 10, 3, 12, 0, 0), now, "fr", fr)).toBe("3 nov.");
    expect(heading(new Date(2026, 11, 21, 1, 0, 0), now, "ja", ja)).toBe("今日");
    expect(heading(new Date(2026, 10, 3, 12, 0, 0), now, "ja", ja)).toBe("11月3日");
  });

  it("groups the rows of one day together", () => {
    const at = (day: number, hour: number) => ({ at: new Date(2026, 11, day, hour).toISOString() });
    const groups = groupByDay([at(3, 18), at(3, 9), at(2, 9)], new Date(2026, 11, 21, 12, 0, 0));
    expect(groups.map((group) => group.rows.length)).toEqual([2, 1]);
  });
});
