// Guards: a "Save all" that counts saved documents, or an empty library that shows kinds with nothing in them.
import { expect, it } from "vitest";
import { hasDocuments, unsavedOf } from "./documents-view.ts";

it("counts only what is not saved, over every kind", () => {
  expect(
    unsavedOf([
      { count: 128, saved: 94 },
      { count: 24, saved: 24 },
      { count: 0, saved: 0 },
    ]),
  ).toBe(34);
  expect(unsavedOf([])).toBe(0);
});

it("has documents as soon as one kind holds one", () => {
  expect(hasDocuments([{ count: 0, saved: 0 }])).toBe(false);
  expect(
    hasDocuments([
      { count: 0, saved: 0 },
      { count: 1, saved: 1 },
    ]),
  ).toBe(true);
});
