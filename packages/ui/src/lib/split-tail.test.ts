import { splitTail } from "@pochimail/ui/lib/split-tail";
import { expect, it } from "vitest";

const senders = (values: number[]) => values.map((value, index) => ({ id: `s${index}`, value }));
const powerLaw = (length: number, biggest: number) =>
  senders(
    Array.from({ length }, (_, index) => Math.max(1, Math.round(biggest / (index + 1) ** 1.1))),
  );
const sum = (items: { value: number }[]) => items.reduce((total, item) => total + item.value, 0);

// Guards: the grouped box swallowing most of the map, or emails lost between the boxes and the tail.
it.each([
  [60, 4200],
  [500, 18000],
  [500, 128400],
])("keeps the tail of %i senders to a fifth of the emails and loses none", (length, biggest) => {
  const all = powerLaw(length, biggest);
  const { shown, tail } = splitTail(all);
  expect(tail.length).toBeGreaterThan(1);
  expect(sum(tail)).toBeLessThanOrEqual(0.2 * sum(all));
  expect(shown.length + tail.length).toBe(length);
  expect(sum(shown) + sum(tail)).toBe(sum(all));
});

// Guards: a flat mailbox grouped as one block, because no sender passes the share cut.
it("shows more senders until the tail fits, even when none is big", () => {
  const { shown, tail } = splitTail(senders(Array.from({ length: 100 }, () => 5)));
  expect(tail).toHaveLength(20);
  expect(shown).toHaveLength(80);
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
