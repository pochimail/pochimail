import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";
import { trackTimers } from "./test-support/timer-teardown.ts";

const hasDom = typeof window !== "undefined";

if (hasDom)
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;

if (hasDom) {
  afterEach(cleanup);
  // Guards: a timer a library never clears firing after the environment is gone (sonner's "window is not defined").
  const timers = trackTimers(globalThis);
  afterAll(timers.clearAll);
}

if (hasDom)
  for (const m of ["setPointerCapture", "releasePointerCapture", "hasPointerCapture"] as const) {
    (Element.prototype as unknown as Record<string, unknown>)[m] ??= () => false;
  }
