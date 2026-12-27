import { afterAll } from "vitest";
import { trackTimers } from "./test-timer-teardown.ts";

class InertResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= InertResizeObserver;

if (typeof window !== "undefined") {
  // Guards: a slow CI runner failing `findBy` on the 1 s default while the whole app is still starting.
  const { configure } = await import("@testing-library/dom");
  configure({ asyncUtilTimeout: 5000 });
  const timers = trackTimers(globalThis);
  afterAll(timers.clearAll);
}
