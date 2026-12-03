import { BarChart } from "@pochimail/ui/components/bar-chart";
import { GrowthLine } from "@pochimail/ui/components/growth-line";
import { SenderMap } from "@pochimail/ui/components/sender-map";
import { SpaceBar } from "@pochimail/ui/components/space-bar";
import { Sparkline } from "@pochimail/ui/components/sparkline";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

const points = [
  { label: "Alerts", value: 1412, valueLabel: "1,412 emails" },
  { label: "Newsletters", value: 706, valueLabel: "706 emails" },
  { label: "Promotions", value: 0, valueLabel: "no emails" },
];

const senders = [
  { id: "a", label: "Local Post", count: 163, countLabel: "163 emails" },
  {
    id: "b",
    label: "Pixel Journal",
    count: 41,
    countLabel: "41 emails",
    pick: "Pochi would leave it",
  },
  { id: "c", label: "Slow Digest", count: 21, countLabel: "21 emails" },
];

const views = [
  [
    "BarChart",
    <BarChart key="b" data={points}>
      Emails by kind
    </BarChart>,
  ],
  [
    "Sparkline",
    <Sparkline key="s" data={points}>
      Emails by kind
    </Sparkline>,
  ],
  [
    "GrowthLine",
    <GrowthLine key="g" data={points}>
      Emails by kind
    </GrowthLine>,
  ],
  [
    "SpaceBar",
    <SpaceBar
      key="p"
      total={1000}
      segments={[
        { label: "Alerts", value: 400, valueLabel: "1,412 emails", pattern: "solid" },
        { label: "Newsletters", value: 300, valueLabel: "706 emails", pattern: "hatched" },
        { label: "Promotions", value: 0, valueLabel: "no emails", pattern: "hatched" },
      ]}
    >
      Emails by kind
    </SpaceBar>,
  ],
  [
    "SenderMap",
    <SenderMap key="m" senders={senders} onSelect={() => {}}>
      Emails by kind
    </SenderMap>,
  ],
] as const;

// Guards: a drawn chart whose numbers only sighted users can read.
it.each(views)(
  "%s gives assistive technology a captioned table and hides the drawing",
  (name, view) => {
    const { container } = render(view);
    expect(screen.getByRole("table", { name: "Emails by kind" })).toBeTruthy();
    expect(screen.getAllByRole("rowheader").length).toBeGreaterThanOrEqual(3);
    for (const svg of container.querySelectorAll("svg"))
      expect(svg.getAttribute("aria-hidden"), name).toBe("true");
  },
);

// Guards: bars scaled to the wrong baseline, or a pick that looks like any other bar.
it("BarChart draws the largest bar at full height and a pick in the pick color", () => {
  const { container } = render(
    <BarChart data={points.map((p, i) => ({ ...p, pick: i === 1 }))}>Emails by kind</BarChart>,
  );
  const bars = [...container.querySelectorAll("rect")];
  expect(bars.map((bar) => Number(bar.getAttribute("height")))).toEqual([96, 48, 0]);
  expect(bars.map((bar) => bar.getAttribute("class"))).toEqual([
    "fill-ink-2",
    "fill-pick",
    "fill-ink-2",
  ]);
});

// Guards: the line losing its ringed dot at today, or Pochi's markers drawn like the rest.
it("GrowthLine labels both ends, rings today and marks a pick", () => {
  const { container } = render(
    <GrowthLine data={points.map((p, i) => ({ ...p, pick: i === 1 }))}>Growth</GrowthLine>,
  );
  const dots = [...container.querySelectorAll("circle")].map((dot) => dot.getAttribute("class"));
  expect(dots).toEqual(["fill-pick", "fill-card stroke-ink-1 stroke-2"]);
  const labels = container.querySelector('[aria-hidden="true"].flex');
  expect(labels?.textContent).toBe("AlertsPromotions");
});

// Guards: can-go space told apart from kept space by color alone.
it("SpaceBar hatches what can go and sizes segments by their share of the total", () => {
  const { container } = render(
    <SpaceBar
      total={1000}
      segments={[
        { label: "Stays", value: 400, valueLabel: "400 MB", pattern: "solid" },
        { label: "Can go", value: 300, valueLabel: "300 MB", pattern: "hatched" },
      ]}
    >
      Space
    </SpaceBar>,
  );
  const [, keep, canGo] = container.querySelectorAll("svg > rect");
  expect(keep?.getAttribute("class")).toBe("fill-ink-1");
  expect(keep?.getAttribute("width")).toBe("160");
  expect(canGo?.getAttribute("fill")).toMatch(/^url\(#.+\)$/);
  expect(canGo?.getAttribute("width")).toBe("120");
});

// Guards: boxes a keyboard user cannot reach or a screen reader cannot name, and a pick that is only a stripe.
it("SenderMap boxes are named buttons that select their sender from the keyboard", async () => {
  const onSelect = vi.fn();
  const user = userEvent.setup();
  render(
    <SenderMap senders={senders} onSelect={onSelect}>
      Emails by sender
    </SenderMap>,
  );
  const map = document.querySelector('[data-slot="sender-map"]') as HTMLElement;
  const boxes = within(map).getAllByRole("button");
  expect(boxes.map((box) => box.textContent)).toEqual([
    "Local Post163 emails",
    "Pixel Journal41 emailsPochi would leave it",
    "Slow Digest21 emails",
  ]);
  expect(boxes[1]?.getAttribute("data-pick")).toBe("true");
  await user.tab();
  await user.tab();
  expect(document.activeElement).toBe(boxes[1]);
  await user.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledWith("b");
});
