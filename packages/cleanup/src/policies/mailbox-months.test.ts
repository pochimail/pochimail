import { describe, expect, it } from "vitest";
import { MAILBOX_MONTHS, monthsEnding } from "./mailbox-months.ts";

describe("monthsEnding", () => {
  // Guards: a window that skips or repeats a month at a year boundary, so a trend shows a hole.
  it("lists consecutive months across a year boundary, the current one last", () => {
    expect(monthsEnding(new Date("2027-02-10T12:00:00Z"), 4)).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });

  // Guards: the window drifting from the constant the Overview promises.
  it("covers the Overview window", () => {
    expect(monthsEnding(new Date("2026-12-04T00:00:00Z"), MAILBOX_MONTHS)).toHaveLength(24);
  });
});
