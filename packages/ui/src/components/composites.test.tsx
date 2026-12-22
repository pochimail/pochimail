import { Button } from "@pochimail/ui/components/button";
import { LedgerRow } from "@pochimail/ui/components/ledger-row";
import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import { StatusLine, StatusStrip } from "@pochimail/ui/components/status-strip";
import { StorageBar } from "@pochimail/ui/components/storage-bar";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// Guards: a Review button that is not wired (or fires twice) in each row that has one.
it.each([
  [
    "recommendation row",
    (onReview: () => void) => (
      <RecommendationRow
        icon={null}
        sentence="Unsubscribe"
        onReview={onReview}
        reviewLabel="Review"
      />
    ),
  ],
])("%s: clicking Review calls onReview once", async (_name, row) => {
  const onReview = vi.fn();
  render(<ul>{row(onReview)}</ul>);
  await userEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(onReview).toHaveBeenCalledTimes(1);
});

// Guards: action children announced inside the live region, or a composed Pause/Resume toggle not working.
it("status strip renders action children outside the live region", async () => {
  function Harness() {
    const [paused, setPaused] = useState(false);
    return (
      <StatusStrip progress={40} headline="Sorting">
        <Button
          variant="secondary"
          size="sm"
          data-slot="status-toggle"
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? "Resume" : "Pause"}
        </Button>
      </StatusStrip>
    );
  }
  render(<Harness />);
  await userEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByRole("button", { name: "Resume" })).toBeTruthy();
  const live = screen.getByRole("status");
  expect(live.querySelector("button")).toBeNull();
});

// Guards: progress announcements lost (brief §6: role=status + aria-live=polite) or a width outside 0-100%.
it("status strip is a polite live region and clamps progress", () => {
  const html = renderToStaticMarkup(<StatusStrip progress={140} headline="Sorting" />);
  expect(html).toContain('role="status"');
  expect(html).toContain('aria-live="polite"');
  expect(html).toContain("width:100%");
  expect(html).toContain("100%</span>");
});

// Guards: a storage bar that is only colors/patterns for screen readers, or legend text drifting from the segments.
it("storage bar names every segment in its label and legend", () => {
  const html = renderToStaticMarkup(
    <StorageBar
      summary="6.4 GB used"
      segments={[
        { id: "a", label: "Worth keeping", value: 33, size: "3.3 GB", pattern: "solid" },
        { id: "b", label: "Can be cleaned", value: 31, size: "3.1 GB", pattern: "hatched" },
      ]}
    />,
  );
  expect(html).toContain('aria-label="6.4 GB used: 3.3 GB Worth keeping, 3.1 GB Can be cleaned"');
  expect(html).toContain("Worth keeping · 3.3 GB");
  expect(html).toContain('data-pattern="hatched"');
});

// Guards: the proportional bar showing below 760px (container query) or its width diverging from the share.
it("ledger bar is hidden until the row is 760px wide and reflects the share", () => {
  const html = renderToStaticMarkup(<LedgerRow label="Newsletters" count={10410} share={0.62} />);
  expect(html).toContain("hidden");
  expect(html).toContain("@tablet:block");
  expect(html).toContain("width:62%");
  expect(renderToStaticMarkup(<LedgerRow label="People" count={3} />)).not.toContain("ledger-bar");
});

// Guards: counts rendered without grouping/locale or without tabular numbers (columns would jitter).
it("ledger counts use the locale and tabular numbers", () => {
  const html = renderToStaticMarkup(<LedgerRow label="x" count={10410} locale="en" />);
  expect(html).toContain("10,410");
  expect(html).toContain("tabular-nums");
});

// Guards: actions under the 32px minimum target or without a visible focus style (brief §6).
it("row actions keep a 32px target and focus-visible ring", () => {
  const html = renderToStaticMarkup(
    <>
      <RecommendationRow icon={null} sentence="b" reviewLabel="Review" />
      <StatusStrip progress={1} headline="c">
        <Button variant="secondary" size="sm">
          Pause
        </Button>
        <Button size="sm">View summary</Button>
      </StatusStrip>
    </>,
  );
  for (const m of html.matchAll(/<button[^>]*class="([^"]*)"/g)) {
    expect(m[1]).toContain("after:h-8");
    expect(m[1]).toContain("focus-visible:ring-2");
  }
  expect(html.match(/<button/g)).toHaveLength(3);
});

// Guards: the status line losing its polite live region, or being unmounted when empty so a later message is not announced.
it("status line stays one mounted polite status region while its content changes", () => {
  const { rerender } = render(<StatusLine />);
  const region = screen.getByRole("status");
  expect(region.getAttribute("aria-live")).toBe("polite");
  rerender(<StatusLine>Offline</StatusLine>);
  expect(screen.getByRole("status")).toBe(region);
  expect(region.textContent).toBe("Offline");
});
