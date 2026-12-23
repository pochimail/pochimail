import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { ScanProgress, ScanProgressPaused } from "@pochimail/ui/components/scan-progress";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

const announcement = () => document.querySelector('[role="status"]')?.textContent;

// Guards: a bar without a value or a name, or a value outside 0 to 100.
it("is a named progressbar with a clamped value when the total is known", () => {
  const { rerender } = render(<ScanProgress value={42}>Reading, 42%</ScanProgress>);
  const bar = screen.getByRole("progressbar", { name: "Reading, 42%" });
  expect(bar.getAttribute("aria-valuenow")).toBe("42");
  rerender(<ScanProgress value={250}>Reading</ScanProgress>);
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
  rerender(<ScanProgress value={Number.NaN}>Reading</ScanProgress>);
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
});

// Guards: an indeterminate bar claiming a value, and a determinate fill that is not the value.
it("is indeterminate without a value, and the fill follows the value otherwise", () => {
  const { rerender } = render(<ScanProgress>Reading</ScanProgress>);
  expect(screen.getByRole("progressbar").hasAttribute("aria-valuenow")).toBe(false);
  expect(document.querySelector('[data-slot="scan-progress-wait"]')).not.toBeNull();
  rerender(<ScanProgress value={30}>Reading</ScanProgress>);
  expect(
    document.querySelector<HTMLElement>('[data-slot="scan-progress-fill"]')?.style.transform,
  ).toBe("scaleX(0.3)");
});

// Guards: a fill that animates layout (width) instead of gliding on the compositor.
it("glides the fill by transform alone", () => {
  render(<ScanProgress value={10}>Reading</ScanProgress>);
  const fill = document.querySelector<HTMLElement>('[data-slot="scan-progress-fill"]');
  expect(fill?.style.transition).toContain("transform 600ms");
  expect(fill?.style.width).toBe("");
});

// Guards: a screen reader reading every percent of a ten-hour scan; only the start, 25%, 50%, 75% and the end are announced.
it("announces only at the start, at each quarter and at the end", () => {
  const { rerender } = render(<ScanProgress value={0}>Started</ScanProgress>);
  expect(announcement()).toBe("Started");
  for (const value of [5, 12, 24]) {
    rerender(<ScanProgress value={value}>{`At ${value}`}</ScanProgress>);
    expect(announcement()).toBe("Started");
  }
  rerender(<ScanProgress value={26}>At 26</ScanProgress>);
  expect(announcement()).toBe("At 26");
  rerender(<ScanProgress value={49}>At 49</ScanProgress>);
  expect(announcement()).toBe("At 26");
  rerender(<ScanProgress value={50}>At 50</ScanProgress>);
  expect(announcement()).toBe("At 50");
  rerender(<ScanProgress value={75}>At 75</ScanProgress>);
  rerender(<ScanProgress value={99}>At 99</ScanProgress>);
  expect(announcement()).toBe("At 75");
  rerender(<ScanProgress value={100}>Done</ScanProgress>);
  expect(announcement()).toBe("Done");
});

// Guards: the unknown-total hairline that stops gliding when Animations are off.
it.each([true, false])("glides without a total when Animations are %s", (animations) => {
  const { container } = render(
    <MotionProvider animations={animations}>
      <ScanProgress>Reading</ScanProgress>
    </MotionProvider>,
  );
  expect(container.querySelector('[data-slot="scan-progress-wait"]')?.className).toContain(
    "animate-scan-glide",
  );
});

// Guards: a bar that still glides under reduced motion.
it("does not transition the fill when Animations are off", () => {
  render(
    <MotionProvider animations={false}>
      <ScanProgress value={10}>Reading</ScanProgress>
    </MotionProvider>,
  );
  expect(
    document.querySelector<HTMLElement>('[data-slot="scan-progress-fill"]')?.style.transition,
  ).toBe("");
});

// Guards: a paused scan drawn like a running one (a fill or a glide), or one that loses its name and value.
it("draws a pause as one still line, named, that keeps the value", () => {
  const { container } = render(<ScanProgressPaused value={42}>Paused</ScanProgressPaused>);
  expect(screen.getByRole("progressbar", { name: "Paused" }).getAttribute("aria-valuenow")).toBe(
    "42",
  );
  expect(container.querySelector('[data-slot="scan-progress-fill"]')).toBeNull();
  expect(container.querySelector('[class*="animate-"]')).toBeNull();
  expect(announcement()).toBe("Paused");
});
