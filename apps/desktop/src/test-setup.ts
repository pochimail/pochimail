import { afterAll } from "vitest";
import { trackTimers } from "./test-timer-teardown.ts";

// jsdom has no ResizeObserver, and Radix form controls (checkbox, switch, radio) construct one as soon as they mount.
// Which screen mounts before a test ends depends on timing, so every test gets the same inert one.
class InertResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= InertResizeObserver;

// Sonner's removal timer must not outlive the jsdom environment (see test-timer-teardown.ts).
if (typeof window !== "undefined") {
  const timers = trackTimers(globalThis);
  afterAll(timers.clearAll);
}
