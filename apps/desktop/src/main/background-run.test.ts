// Guards: an automated run taking focus or showing itself, or a release build obeying the test switch.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  backgroundRun,
  backgroundWindowOptions,
  showBehind,
  stayBehind,
} from "./background-run.ts";

const asked = { POCHIMAIL_BACKGROUND: "1" };
afterEach(() => vi.unstubAllGlobals());

const shown = (platform: NodeJS.Platform): unknown[][] => {
  const calls: unknown[][] = [];
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push([name, ...args]);
    };
  showBehind(
    {
      setIgnoreMouseEvents: record("ignoreMouse"),
      setOpacity: record("opacity"),
      setShape: record("shape"),
      showInactive: record("showInactive"),
      webContents: { setBackgroundThrottling: record("throttling") },
    },
    platform,
  );
  return calls;
};

describe("background run", () => {
  it("is on only when a dev or e2e build asks for it", () => {
    vi.stubGlobal("__POCHIMAIL_DEMO__", true);
    expect(backgroundRun(asked)).toBe(true);
    expect(backgroundRun({})).toBe(false);
    vi.stubGlobal("__POCHIMAIL_DEMO__", false);
    expect(backgroundRun(asked)).toBe(false);
  });

  it.each(["darwin", "win32"] as const)("shows a see-through, unfocused window on %s", (os) => {
    expect(shown(os)).toEqual([
      ["throttling", false],
      ["ignoreMouse", true],
      ["opacity", 0],
      ["showInactive"],
    ]);
  });

  it("clips the window to one pixel on Linux, which has no opacity", () => {
    expect(shown("linux")).toEqual([
      ["throttling", false],
      ["ignoreMouse", true],
      ["shape", [{ x: 0, y: 0, width: 1, height: 1 }]],
      ["showInactive"],
    ]);
  });

  it("keeps out of the taskbar, and out of the Dock on macOS only", () => {
    for (const os of ["darwin", "win32"] as const)
      expect(backgroundWindowOptions(os)).toEqual({
        skipTaskbar: true,
        enableLargerThanScreen: true,
      });
    expect(backgroundWindowOptions("linux")).toEqual({ type: "toolbar" });
    const setActivationPolicy = vi.fn();
    stayBehind({ setActivationPolicy }, "linux");
    stayBehind({ setActivationPolicy }, "win32");
    expect(setActivationPolicy).not.toHaveBeenCalled();
    stayBehind({ setActivationPolicy }, "darwin");
    expect(setActivationPolicy).toHaveBeenCalledWith("accessory");
  });
});
