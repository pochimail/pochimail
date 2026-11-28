// @vitest-environment jsdom
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./error-boundary.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Broken(): never {
  throw new Error("screen failed");
}

// Guards: a crash screen with no stack to diagnose it, or a rename of the logged event blinding the E2E smoke, which looks for "renderer-error" in the console.
it("logs a render failure as the renderer-error event", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  render(
    <I18nProvider locale="en">
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>
    </I18nProvider>,
  );
  const events = logged.mock.calls.flatMap(([line]) => {
    try {
      return [JSON.parse(String(line)) as { event?: string; message?: string; stack?: string }];
    } catch {
      return [];
    }
  });
  expect(events).toContainEqual(
    expect.objectContaining({
      event: "renderer-error",
      message: "screen failed",
      stack: expect.stringContaining("screen failed"),
    }),
  );
});

// Guards: a crash screen that leaks the technical message up front or offers no way forward.
it("shows plain words with one action and keeps the message behind Show details", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  render(
    <I18nProvider locale="en">
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>
    </I18nProvider>,
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(screen.queryByText("screen failed")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show details" }));
  expect(screen.getByText("screen failed")).toBeTruthy();
});
