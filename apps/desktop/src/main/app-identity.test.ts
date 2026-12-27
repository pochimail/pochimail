import { expect, it, vi } from "vitest";
import { separateFromRelease } from "./app-identity.ts";

const namesFor = (...args: [boolean, "small" | undefined]) => {
  const setName = vi.fn();
  separateFromRelease({ setName }, ...args);
  return setName.mock.calls;
};

// Guards: a dev, demo or local build using the release's keychain item, or a release leaving it.
it("renames every build except a release", () => {
  expect(namesFor(true, undefined)).toEqual([]);
  expect(namesFor(false, undefined)).toEqual([["Pochimail Dev"]]);
  expect(namesFor(false, "small")).toEqual([["Pochimail Demo"]]);
});
