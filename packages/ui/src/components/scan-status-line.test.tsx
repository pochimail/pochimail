import { ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

// Guards: a status change that is not announced, or a line that implies a total the scan does not know.
it("is one polite live region that keeps its place while the text changes", () => {
  const { rerender } = render(<ScanStatusLine status="idle">Checked 4 min ago</ScanStatusLine>);
  const region = screen.getByRole("status");
  expect(region.getAttribute("aria-live")).toBe("polite");
  rerender(
    <ScanStatusLine status="offline">Offline. I will check when you are back</ScanStatusLine>,
  );
  expect(screen.getByRole("status")).toBe(region);
  expect(region.textContent).toContain("Offline");
  expect(region.dataset.status).toBe("offline");
});

it("shows a named progress line only while scanning with a known total", () => {
  const { rerender } = render(
    <ScanStatusLine status="scanning" progress={42}>
      Reading · 42%
    </ScanStatusLine>,
  );
  const bar = screen.getByRole("progressbar", { name: "Reading · 42%" });
  expect(bar.getAttribute("aria-valuenow")).toBe("42");
  expect(document.querySelector<HTMLElement>('[data-slot="scan-status-fill"]')?.style.width).toBe(
    "42%",
  );
  rerender(<ScanStatusLine status="scanning">Reading</ScanStatusLine>);
  expect(screen.queryByRole("progressbar")).toBeNull();
  rerender(
    <ScanStatusLine status="done" progress={100}>
      Done
    </ScanStatusLine>,
  );
  expect(screen.queryByRole("progressbar")).toBeNull();
});

it("renders the caller's action beside the text", () => {
  render(
    <ScanStatusLine status="idle" action={<button type="button">Check now</button>}>
      Checked 4 min ago
    </ScanStatusLine>,
  );
  expect(screen.getByRole("button", { name: "Check now" })).toBeTruthy();
});
