import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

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

if (hasDom) afterEach(cleanup);

if (hasDom)
  for (const m of ["setPointerCapture", "releasePointerCapture", "hasPointerCapture"] as const) {
    (Element.prototype as unknown as Record<string, unknown>)[m] ??= () => false;
  }
