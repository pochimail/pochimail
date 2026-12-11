import { expect, it } from "vitest";
import { demoDocuments, demoSwitches } from "./demo.ts";

// Guards: a packaged app (no demo scale) forwarding the first-run, signed-out or pace switches to the worker, or a bad pace reaching it.
it("forwards no switch without a demo scale, and drops invalid paces", () => {
  const env = {
    POCHIMAIL_DEMO_FIRST_RUN: "1",
    POCHIMAIL_DEMO_SIGNED_OUT: "1",
    POCHIMAIL_DEMO_SCAN_PACE_MS: "200",
  };
  expect(demoSwitches(undefined, env)).toEqual({ POCHIMAIL_DEMO: "" });
  expect(demoSwitches("small", env)).toEqual({
    POCHIMAIL_DEMO: "small",
    POCHIMAIL_DEMO_FIRST_RUN: "1",
    POCHIMAIL_DEMO_SIGNED_OUT: "1",
    POCHIMAIL_DEMO_SCAN_PACE_MS: "200",
  });
  for (const pace of ["0", "-5", "1.5", "abc", ""])
    expect(demoSwitches("small", { POCHIMAIL_DEMO_SCAN_PACE_MS: pace })).toEqual({
      POCHIMAIL_DEMO: "small",
    });
});

// Guards: a demo library size that is not a count, or that main forwards to a worker that is not in demo mode.
it("takes a document count from 0 to 200,000 and forwards it only in demo mode", () => {
  expect(["0", "24", "100000"].map(demoDocuments)).toEqual([0, 24, 100000]);
  expect(["", "-1", "1.5", "many", "200001", undefined].map(demoDocuments)).toEqual(
    Array.from({ length: 6 }, () => undefined),
  );
  expect(demoSwitches("small", { POCHIMAIL_DEMO_DOCUMENTS: "0" })).toMatchObject({
    POCHIMAIL_DEMO_DOCUMENTS: "0",
  });
  expect(demoSwitches(undefined, { POCHIMAIL_DEMO_DOCUMENTS: "5" })).toEqual({
    POCHIMAIL_DEMO: "",
  });
});
