import { Button } from "@pochimail/ui/components/button";
import { LedgerCount } from "@pochimail/ui/components/ledger-row";
import {
  RecommendationAction,
  RecommendationRow,
} from "@pochimail/ui/components/recommendation-row";
import { StatusLine, StatusStrip } from "@pochimail/ui/components/status-strip";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// Guards: a Review button that is not wired, or fires twice.
it("recommendation row: clicking Review calls its handler once", async () => {
  const onClick = vi.fn();
  render(
    <ul>
      <RecommendationRow>
        <RecommendationAction onClick={onClick}>Review</RecommendationAction>
      </RecommendationRow>
    </ul>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(onClick).toHaveBeenCalledTimes(1);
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

// Guards: counts without tabular numbers (columns would jitter).
it("ledger counts use tabular numbers", () => {
  const html = renderToStaticMarkup(<LedgerCount>10,410</LedgerCount>);
  expect(html).toContain("tabular-nums");
});

// Guards: actions under the 32px minimum target or without a visible focus style (brief §6).
it("row actions keep a 32px target and focus-visible ring", () => {
  const html = renderToStaticMarkup(
    <StatusStrip progress={1} headline="c">
      <Button variant="secondary" size="sm">
        Pause
      </Button>
      <Button size="sm">View summary</Button>
    </StatusStrip>,
  );
  for (const m of html.matchAll(/<button[^>]*class="([^"]*)"/g)) {
    expect(m[1]).toContain("after:h-8");
    expect(m[1]).toContain("focus-visible:ring-2");
  }
  expect(html.match(/<button/g)).toHaveLength(2);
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
