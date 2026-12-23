import { afterAll } from "vitest";
import { trackTimers } from "./test-timer-teardown.ts";

class InertResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= InertResizeObserver;

if (typeof window !== "undefined") {
  const timers = trackTimers(globalThis);
  afterAll(timers.clearAll);
}
