import { splitTail } from "@pochimail/ui/lib/split-tail";
import { expect, it } from "vitest";

const senders = (values: number[]) => values.map((value, index) => ({ id: `s${index}`, value }));
const powerLaw = (length: number, biggest: number) =>
  senders(
    Array.from({ length }, (_, index) => Math.max(1, Math.round(biggest / (index + 1) ** 1.1))),
  );
const sum = (items: { value: number }[]) => items.reduce((total, item) => total + item.value, 0);

// Guards: the grouped box swallowing most of a typical, skewed map, or emails lost between the boxes and the tail.
it.each([
  [60, 4200],
  [60, 128400],
])(
  "keeps the tail of %i skewed senders to a fifth of the emails and loses none",
  (length, biggest) => {
    const all = powerLaw(length, biggest);
    const { shown, tail } = splitTail(all);
    expect(tail.length).toBeGreaterThan(1);
    expect(sum(tail)).toBeLessThanOrEqual(0.2 * sum(all));
    expect(shown.length).toBeLessThanOrEqual(40);
    expect(sum(shown) + sum(tail)).toBe(sum(all));
  },
);

// Guards: hundreds of boxes nobody can read, however long the tail is.
it("never shows more than 40 boxes, and keeps every email in the tail", () => {
  const all = powerLaw(500, 18000);
  const { shown, tail } = splitTail(all);
  expect(shown.length).toBeLessThanOrEqual(40);
  expect(shown.length + tail.length).toBe(500);
  expect(sum(shown) + sum(tail)).toBe(sum(all));
});

// Guards: a flat mailbox cut into 400 slivers, or a lone box per straggler past the ceiling.
it.each([
  [500, 0],
  [100, 40],
])("a flat mailbox of %i equal senders gets at most 40 boxes and one tail", (length, boxes) => {
  const { shown, tail } = splitTail(senders(Array.from({ length }, () => 5)));
  expect(shown).toHaveLength(boxes);
  expect(shown.length + tail.length).toBe(length);
  expect(tail.length).toBeGreaterThan(1);
});

// Guards: a mailbox of 15 emails getting a pointless tail box.
it("groups nothing when every sender fits", () => {
  const { shown, tail } = splitTail(senders([6, 4, 3, 1, 1]));
  expect(shown).toHaveLength(5);
  expect(tail).toEqual([]);
});

// Guards: a lone straggler grouped by itself.
it("never groups a single sender", () => {
  const { shown, tail } = splitTail(senders([500, 500, 1]));
  expect(shown).toHaveLength(3);
  expect(tail).toEqual([]);
});

// Guards: boxes in input order, or senders with nothing, NaN or a negative count taking a box.
it("sorts the biggest first and drops senders with no valid count", () => {
  const { shown, tail } = splitTail(senders([3, 0, 9, Number.NaN, -2, 6]));
  expect(shown.map((item) => item.value)).toEqual([9, 6, 3]);
  expect(tail).toEqual([]);
});

it("splits nothing from nothing", () => {
  expect(splitTail([])).toEqual({ shown: [], tail: [] });
});
