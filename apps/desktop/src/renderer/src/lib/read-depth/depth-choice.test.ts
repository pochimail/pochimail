// Guards: offering to read again what is read, or a first choice that is not the usual year.
import { describe, expect, it } from "vitest";
import { depthOptions, selectedOption } from "./depth-choice.ts";

const since = (year: number) => `${year}-01-01T00:00:00.000Z`;
const count = (read: string | null | undefined) => ({
  status: "counted" as const,
  read: read === undefined ? null : { since: read },
  depths: [2027, 2026, 2025, 2024, 2022, undefined].map((year) => ({
    since: year === undefined ? null : since(year),
    count: 1,
    minutes: null,
  })),
});

const had = (read: string | null | undefined) =>
  depthOptions(count(read)).map((option) => option.had);

describe("depthOptions", () => {
  it("closes the depths already read", () => {
    expect(had(undefined)).toEqual([false, false, false, false, false, false]);
    expect(had(since(2025))).toEqual([true, true, true, false, false, false]);
    expect(had(null)).toEqual([true, true, true, true, true, true]);
  });

  it("offers a year first, or the nearest depth still unread", () => {
    expect(selectedOption(depthOptions(count(undefined)), undefined)?.depth).toBe(12);
    expect(selectedOption(depthOptions(count(since(2024))), undefined)?.depth).toBe(36);
    expect(selectedOption(depthOptions(count(undefined)), 3)?.depth).toBe(3);
  });
});
