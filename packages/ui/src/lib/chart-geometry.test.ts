import { areaPath, linePath, plotPoints } from "@pochimail/ui/lib/chart-geometry";
import { expect, it } from "vitest";

// Guards: a series drawn upside down, off the plot, or squashed when it holds a single value.
it("plots zero at the bottom, the maximum at the top and spans the width", () => {
  const points = plotPoints([0, 5, 10], 100, 50, 1);
  expect(points.map((p) => p.x)).toEqual([0, 50, 100]);
  expect(points[0]?.y).toBe(49);
  expect(points[2]?.y).toBe(1);
  expect(plotPoints([7], 100, 50, 1)).toEqual([{ x: 100, y: 1 }]);
  expect(plotPoints([], 100, 50, 1)).toEqual([]);
});

it("closes the area down to the bottom edge", () => {
  const points = plotPoints([1, 2], 10, 10, 0);
  expect(linePath(points)).toBe("M0.0 5.0 L10.0 0.0");
  expect(areaPath(points, 10, 10)).toBe("M0.0 5.0 L10.0 0.0 L10 10 L0 10 Z");
});

// Guards: NaN or a negative value reaching an SVG path, which would drop the whole chart.
it("treats negative and non-finite values as zero and keeps a flat series on the baseline", () => {
  const points = plotPoints([-5, Number.NaN, Number.POSITIVE_INFINITY, 0], 90, 50, 0);
  expect(points.every((p) => p.y === 50 && Number.isFinite(p.x))).toBe(true);
  expect(linePath(points)).not.toMatch(/NaN|Infinity/);
});
