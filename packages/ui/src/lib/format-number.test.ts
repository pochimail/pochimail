import { formatCount, formatPercent } from "@pochimail/ui/lib/format-number";
import { expect, it } from "vitest";

// Guards: a 100,000-email sender overflowing its box with six digits, or small counts losing their grouping.
it("groups small counts and compacts large ones", () => {
  expect(formatCount(0, "en")).toBe("0");
  expect(formatCount(15, "en")).toBe("15");
  expect(formatCount(1240, "en")).toBe("1,240");
  expect(formatCount(9999, "en")).toBe("9,999");
  expect(formatCount(12940, "en")).toBe("12.9K");
  expect(formatCount(100000, "en")).toBe("100K");
  expect(formatCount(1250000, "en")).toBe("1.3M");
  expect(formatCount(12940, "ja")).toBe("1.3万");
});

// Guards: a progress that reads 100% before the scan ends, or NaN reaching the screen.
it("rounds a percentage down and clamps it", () => {
  expect(formatPercent(42.9, "en")).toBe("42%");
  expect(formatPercent(99.99, "en")).toBe("99%");
  expect(formatPercent(150, "en")).toBe("100%");
  expect(formatPercent(-3, "en")).toBe("0%");
  expect(formatPercent(Number.NaN, "en")).toBe("0%");
});
