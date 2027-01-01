import { describe, expect, it, vi } from "vitest";
import {
  type FocusableWindow,
  focusOrCreateWindow,
  holdSingleInstanceLock,
  isHiddenLaunch,
  onSecondLaunch,
} from "./single-instance.ts";

const appWith = (lock: boolean) => {
  const listeners: Array<(event: unknown, argv: string[]) => void> = [];
  return {
    listeners,
    app: {
      requestSingleInstanceLock: () => lock,
      quit: vi.fn(),
      on: (_event: "second-instance", listener: (event: unknown, argv: string[]) => void) =>
        listeners.push(listener),
    },
  };
};

const windowWith = (minimized: boolean) => {
  const calls: string[] = [];
  const window: FocusableWindow = {
    isMinimized: () => minimized,
    restore: () => calls.push("restore"),
    show: () => calls.push("show"),
    focus: () => calls.push("focus"),
  };
  return { calls, window };
};

describe("holdSingleInstanceLock", () => {
  // Guards: a second process starting a window, worker, tray or storage gate on the database the first one has open.
  it("quits and starts nothing when the lock is refused", () => {
    const { app, listeners } = appWith(false);
    expect(holdSingleInstanceLock(app)).toBe(false);
    expect(app.quit).toHaveBeenCalledOnce();
    expect(listeners).toHaveLength(0);
  });

  // Guards: the instance that holds the lock quitting on its own start.
  it("keeps running when it holds the lock", () => {
    const { app } = appWith(true);
    expect(holdSingleInstanceLock(app)).toBe(true);
    expect(app.quit).not.toHaveBeenCalled();
  });
});

describe("onSecondLaunch", () => {
  // Guards: a second launch opening a window, and so the worker and the database, while files are being erased.
  it("does nothing on a second launch while the erase is pending, then brings the window forward", async () => {
    const { app, listeners } = appWith(true);
    const openOrFocus = vi.fn();
    let finishErase: (done: boolean) => void = () => {};
    const listening = onSecondLaunch(
      app,
      new Promise((resolve) => (finishErase = resolve)),
      openOrFocus,
    );

    for (const listener of listeners) listener({}, []);
    expect(openOrFocus).not.toHaveBeenCalled();

    finishErase(true);
    expect(await listening).toBe(true);
    listeners[0]?.({}, ["pochimail", "--background"]);
    expect(openOrFocus).toHaveBeenCalledExactlyOnceWith(["pochimail", "--background"]);
  });

  // Guards: a second launch opening the app half erased after the erase failed.
  it("never listens when the erase failed", async () => {
    const { app, listeners } = appWith(true);
    expect(await onSecondLaunch(app, Promise.resolve(false), vi.fn())).toBe(false);
    expect(listeners).toHaveLength(0);
  });
});

// Guards: a client's launch opening a window, or a normal launch opening none.
it("reads a hidden launch from its switch only", () => {
  expect(isHiddenLaunch(["pochimail", "--background"])).toBe(true);
  expect(isHiddenLaunch(["pochimail", "--background-color=red"])).toBe(false);
});

describe("focusOrCreateWindow", () => {
  // Guards: a minimized window staying hidden after a second launch, or a second window beside the first.
  it.each([
    [true, ["restore", "show", "focus"]],
    [false, ["show", "focus"]],
  ])(
    "shows and focuses the existing window (minimized: %s) and creates none",
    (minimized, calls) => {
      const { window, calls: seen } = windowWith(minimized);
      const create = vi.fn();
      focusOrCreateWindow([window], create);
      expect(seen).toEqual(calls);
      expect(create).not.toHaveBeenCalled();
    },
  );

  // Guards: a launch while the app sits in the tray, or on macOS with no windows, doing nothing.
  it("creates a window when there is none", () => {
    const create = vi.fn();
    focusOrCreateWindow([], create);
    expect(create).toHaveBeenCalledOnce();
  });
});
