import { describe, expect, it } from "vitest";
import { latestRun } from "./finished-scan.ts";

const at = (minutes: number) => minutes * 60_000;
const iso = (minutes: number) => new Date(at(minutes)).toISOString();

describe("latestRun", () => {
  // Guards: a scan that ended before the screen opened being forgotten, or an older record replacing a newer one.
  it("takes the scan seen ending, else the newer of the device's record and the worker's digest", () => {
    const seen = { at: at(9), processed: 40 };
    expect(latestRun(seen, { at: at(8), processed: 1 }, iso(10))).toBe(seen);
    expect(latestRun(null, { at: at(5), processed: 7 }, iso(6))).toEqual({
      at: at(6),
      processed: null,
    });
    expect(latestRun(null, { at: at(7), processed: 7 }, iso(6))).toEqual({
      at: at(7),
      processed: 7,
    });
    expect(latestRun(null, null, iso(3))).toEqual({ at: at(3), processed: null });
    expect(latestRun(null, null, undefined)).toBeNull();
    expect(latestRun(null, { at: at(2), processed: 2 }, "not a date")).toEqual({
      at: at(2),
      processed: 2,
    });
  });
});
