import { layoutTreemap } from "@pochimail/ui/lib/treemap";
import { expect, it } from "vitest";

const items = [163, 96, 70, 55, 48, 41, 37, 33, 30, 25, 22, 21, 18].map((value) => ({
  id: `s${value}`,
  value,
}));

// Guards: a box area that stops matching its count, or boxes that leave gaps or spill out of the map.
it("tiles the whole rectangle with boxes sized by value", () => {
  const boxes = layoutTreemap(items, 1000, 500);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  expect(boxes).toHaveLength(items.length);
  expect(boxes.reduce((sum, b) => sum + b.width * b.height, 0)).toBeCloseTo(1000 * 500, 3);
  for (const box of boxes) {
    const value = items.find((item) => item.id === box.id)?.value ?? 0;
    expect((box.width * box.height) / (1000 * 500)).toBeCloseTo(value / total, 6);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1000 + 1e-6);
    expect(box.y + box.height).toBeLessThanOrEqual(500 + 1e-6);
  }
});

// Guards: boxes overlapping, which would hide one sender behind another.
it("never overlaps two boxes", () => {
  const boxes = layoutTreemap(items, 1000, 500);
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) {
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      expect(overlapX <= 1e-6 || overlapY <= 1e-6, `${a.id} and ${b.id}`).toBe(true);
    }
});

// Guards: a zero count dividing by zero or producing an empty box.
it("drops items without a value and handles an empty list", () => {
  expect(layoutTreemap([{ id: "none", value: 0 }], 100, 100)).toEqual([]);
  expect(layoutTreemap([], 100, 100)).toEqual([]);
  expect(layoutTreemap([{ id: "only", value: 5 }], 100, 50)).toEqual([
    { id: "only", x: 0, y: 0, width: 100, height: 50 },
  ]);
});
