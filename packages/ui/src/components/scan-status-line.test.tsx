import { ScanStatusAction, ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

// Guards: a status change that is not announced, or the percentage chattering through the live region at every tick.
it("announces the status words politely and keeps the percentage out of the live region", () => {
  const { rerender } = render(
    <ScanStatusLine status="scanning" percent="42%">
      Reading
    </ScanStatusLine>,
  );
  const region = screen.getByRole("status");
  expect(region.getAttribute("aria-live")).toBe("polite");
  expect(region.textContent).toBe("Reading");
  expect(document.querySelector('[data-slot="scan-status-line"]')?.textContent).toContain("42%");
  expect(screen.getByText("42%").getAttribute("aria-hidden")).toBe("true");
  rerender(
    <ScanStatusLine status="scanning" percent="43%">
      Reading
    </ScanStatusLine>,
  );
  expect(screen.getByRole("status")).toBe(region);
  rerender(<ScanStatusLine status="offline">Offline</ScanStatusLine>);
  expect(screen.getByRole("status")).toBe(region);
  expect(region.textContent).toBe("Offline");
});

// Guards: a percentage shown when the scan has no total, or after it stopped being a scan.
it("shows a percentage only while scanning with a known total", () => {
  const text = () => document.querySelector('[data-slot="scan-status-line"]')?.textContent ?? "";
  const { rerender } = render(<ScanStatusLine status="scanning">Reading</ScanStatusLine>);
  expect(text()).not.toContain("%");
  rerender(
    <ScanStatusLine status="done" percent="100%">
      Done
    </ScanStatusLine>,
  );
  expect(text()).not.toContain("%");
});

// Guards: an action without a name, or a shortcut hint that is not part of the button.
it("renders the one action, as a keyboard-reachable button with its shortcut hint", () => {
  render(
    <ScanStatusLine
      status="idle"
      action={<ScanStatusAction shortcut="⌘R">Scan now</ScanStatusAction>}
    >
      Checked 4 min ago
    </ScanStatusLine>,
  );
  const button = screen.getByRole("button", { name: /Scan now/ });
  expect(button.textContent).toBe("Scan now⌘R");
  expect(button.tagName).toBe("BUTTON");
});

it("has no action when offline, and no colored block", () => {
  render(<ScanStatusLine status="offline">Offline</ScanStatusLine>);
  expect(screen.queryByRole("button")).toBeNull();
  const line = document.querySelector('[data-slot="scan-status-line"]');
  expect(line?.className).not.toMatch(/\bbg-/);
});
