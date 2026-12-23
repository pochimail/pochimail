import { useToastLift } from "@pochimail/ui/components/sonner";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Bar() {
  return <section ref={useToastLift()} />;
}

// Guards: a toast drawn over a bottom bar, a lift that goes stale when the page scrolls, or one left behind after the bar is gone.
it("lifts toasts above a bottom bar, follows scrolling, and drops the lift when the bar unmounts", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: () => void) {}
      observe() {
        this.callback();
      }
      disconnect() {}
    },
  );
  let top = 700;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ top }) as DOMRect,
  );
  const lift = () => document.documentElement.style.getPropertyValue("--toast-lift");
  const { unmount } = render(<Bar />);
  expect(lift()).toBe(`${innerHeight - 700 + 12}px`);
  top = 600;
  act(() => {
    document.dispatchEvent(new Event("scroll"));
  });
  expect(lift()).toBe(`${innerHeight - 600 + 12}px`);
  unmount();
  expect(lift()).toBe("");
});
