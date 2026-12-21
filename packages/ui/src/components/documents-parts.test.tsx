import { DocPreview } from "@pochimail/ui/components/doc-preview";
import {
  KindCard,
  KindCardBar,
  KindCardDestination,
  KindCardSelect,
} from "@pochimail/ui/components/kind-card";
import { Monogram } from "@pochimail/ui/components/monogram";
import { MonthStrip, MonthStripMark } from "@pochimail/ui/components/month-strip";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

// Guards: a month that only differs by color (the strip must be readable in forced colors and by shape), or a strip that reads as twelve separate pictures.
it("draws saved, only-in-Gmail and empty months with three different shapes, read as one picture", () => {
  const { container } = render(
    <MonthStrip aria-label="Saved in 1 month">
      <MonthStripMark state="saved" />
      <MonthStripMark state="missing" />
      <MonthStripMark state="none" />
    </MonthStrip>,
  );
  const marks = [...container.querySelectorAll('[data-slot="month-strip-mark"]')].map(
    (mark) => mark.className,
  );
  expect(new Set(marks).size).toBe(3);
  expect(marks[1]).toContain("border-dashed");
  expect(screen.getByRole("img", { name: "Saved in 1 month" })).toBeTruthy();
  expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
});

// Guards: a card whose Change sits inside its selecting button (a control inside a control), or a selection nobody can announce.
it("keeps the folder control out of the selecting button and reports the selection", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  const change = vi.fn();
  render(
    <KindCard>
      <KindCardSelect aria-pressed="true" onClick={select}>
        Invoices
      </KindCardSelect>
      <KindCardBar value={3} max={4} />
      <KindCardDestination>
        <button type="button" onClick={change}>
          Change
        </button>
      </KindCardDestination>
    </KindCard>,
  );
  const selecting = screen.getByRole("button", { name: "Invoices" });
  expect(selecting.getAttribute("aria-pressed")).toBe("true");
  expect(selecting.contains(screen.getByRole("button", { name: "Change" }))).toBe(false);
  await user.click(selecting);
  await user.click(screen.getByRole("button", { name: "Change" }));
  expect(select).toHaveBeenCalledOnce();
  expect(change).toHaveBeenCalledOnce();
});

// Guards: a bar that overflows its track, or shows progress for a kind with nothing in it.
it.each([
  [3, 4, "75%"],
  [9, 4, "100%"],
  [-1, 4, "0%"],
  [0, 0, "0%"],
])("fills %s of %s as %s", (value, max, width) => {
  const { container } = render(<KindCardBar value={value} max={max} />);
  expect(container.querySelector("span > span")?.getAttribute("style")).toContain(
    `width: ${width}`,
  );
});

// Guards: a tile that is not the issuer's, or that overflows on a long name.
it.each([
  ["Harbor Energy", "HE"],
  ["northwind telecom ltd", "NT"],
  ["Atlas", "AT"],
  ["山田 商店", "山"],
  ["김민수", "김"],
  ["ヤマダ電機", "ヤ"],
  ["The Northern Regional Electricity and Gas Distribution Company", "TN"],
])("draws %s as %s", (issuer, letters) => {
  const { container } = render(<Monogram issuer={issuer} />);
  expect(container.querySelector('[data-slot="monogram"]')?.textContent).toBe(letters);
});

// Guards: a page that a screen reader announces as an image of nothing.
it("keeps previews decorative, and draws no monogram without a name", () => {
  const { container } = render(
    <>
      <DocPreview>
        <img alt="" src="data:," />
      </DocPreview>
      <Monogram issuer="  " />
      <Monogram issuer="Harbor Energy" />
    </>,
  );
  expect(container.querySelector('[data-slot="doc-preview"]')?.getAttribute("aria-hidden")).toBe(
    "true",
  );
  expect(
    [...container.querySelectorAll('[data-slot="monogram"]')].map((m) => m.textContent),
  ).toEqual(["HE"]);
});
