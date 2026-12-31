// Guards: an automated run taking focus on a Mac, or a release build obeying the test switch.
import { afterEach, describe, expect, it, vi } from "vitest";
import { backgroundRun, showBehind } from "./background-run.ts";

const asked = { POCHIMAIL_BACKGROUND: "1" };
afterEach(() => vi.unstubAllGlobals());

describe("background run", () => {
  it("is on only when a dev or e2e build on a Mac asks for it", () => {
    vi.stubGlobal("__POCHIMAIL_DEMO__", true);
    expect(backgroundRun("darwin", asked)).toBe(true);
    expect(backgroundRun("darwin", {})).toBe(false);
    expect(backgroundRun("linux", asked)).toBe(false);
    vi.stubGlobal("__POCHIMAIL_DEMO__", false);
    expect(backgroundRun("darwin", asked)).toBe(false);
  });

  it("shows the window see-through and click-through without focusing it", () => {
    const calls: unknown[][] = [];
    const record =
      (name: string) =>
      (...args: unknown[]) => {
        calls.push([name, ...args]);
      };
    showBehind({
      setOpacity: record("opacity"),
      setIgnoreMouseEvents: record("ignoreMouse"),
      showInactive: record("showInactive"),
      webContents: { setBackgroundThrottling: record("throttling") },
    });
    expect(calls).toEqual([
      ["throttling", false],
      ["opacity", 0],
      ["ignoreMouse", true],
      ["showInactive"],
    ]);
  });
});
