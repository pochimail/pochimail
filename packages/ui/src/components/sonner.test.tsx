import { Toaster, toast, useToastLift } from "@pochimail/ui/components/sonner";
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { act, cleanup, render, screen } from "@testing-library/react";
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

// Guards: a toast a screen reader never announces, or whose region and close button it reads in English.
it("shows a toast inside a polite live region named in the app's language", async () => {
  render(
    <I18nProvider locale="ja">
      <Toaster />
    </I18nProvider>,
  );
  const region = screen.getByRole("region", { name: /^通知/u });
  expect(region.getAttribute("aria-live")).toBe("polite");
  act(() => {
    toast("saved", { closeButton: true });
  });
  expect(region.contains(await screen.findByText("saved"))).toBe(true);
  expect(screen.getByRole("button", { name: "閉じる" })).toBeDefined();
});
