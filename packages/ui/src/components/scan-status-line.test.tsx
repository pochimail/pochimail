import { ScanStatusAction, ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

// Guards: a status change that is not announced, or the count chattering through the live region at every tick.
it("announces the status words politely and keeps the count out of the live region", () => {
  const { rerender } = render(
    <ScanStatusLine status="scanning" count="2,016 of 4,800">
      Reading
    </ScanStatusLine>,
  );
  const region = screen.getByRole("status");
  expect(region.getAttribute("aria-live")).toBe("polite");
  expect(region.textContent).toBe("Reading");
  expect(screen.getByText("2,016 of 4,800").getAttribute("aria-hidden")).toBe("true");
  rerender(
    <ScanStatusLine status="scanning" count="2,017 of 4,800">
      Reading
    </ScanStatusLine>,
  );
  expect(screen.getByRole("status")).toBe(region);
  rerender(<ScanStatusLine status="offline">Offline</ScanStatusLine>);
  expect(screen.getByRole("status")).toBe(region);
  expect(region.textContent).toBe("Offline");
});

// Guards: an action without a name, or a shortcut hint that is not part of the button.
it("renders the one action, as a keyboard-reachable button with its shortcut hint", () => {
  render(
    <ScanStatusLine
      status="idle"
      action={<ScanStatusAction shortcut="⌘R">Check now</ScanStatusAction>}
    >
      Checked 4 min ago
    </ScanStatusLine>,
  );
  const button = screen.getByRole("button", { name: /Check now/ });
  expect(button.textContent).toBe("Check now⌘R");
  expect(button.tagName).toBe("BUTTON");
});

it("has no action when offline, and no colored block", () => {
  render(<ScanStatusLine status="offline">Offline</ScanStatusLine>);
  expect(screen.queryByRole("button")).toBeNull();
  const line = document.querySelector('[data-slot="scan-status-line"]');
  expect(line?.className).not.toMatch(/\bbg-/);
});
