// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { readLastScan, writeLastScan } from "./last-scan-store.ts";

afterEach(() => window.localStorage.clear());

// Guards: "Last scan 12 min ago" lost on restart, or a damaged stored value crashing the shell.
it("keeps the last scan across reads and ignores a damaged value", () => {
  expect(readLastScan()).toBeNull();
  writeLastScan({ at: 1000, processed: 48 });
  expect(readLastScan()).toEqual({ at: 1000, processed: 48 });
  window.localStorage.setItem("pochimail.lastScan", '{"at":"x"}');
  expect(readLastScan()).toBeNull();
});
