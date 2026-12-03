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

const describeSmaller = ({ senders: count, emails }: { senders: number; emails: number }) => ({
  label: `${count} smaller senders`,
  countLabel: `${emails} emails`,
});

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
    <SenderMap key="m" senders={senders} onSelect={() => {}} describeSmaller={describeSmaller}>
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
it("BarChart draws the largest bar at full height and a pick striped and outlined", () => {
  const { container } = render(
    <BarChart data={points.map((p, i) => ({ ...p, pick: i === 1 }))}>Emails by kind</BarChart>,
  );
  const bars = [...container.querySelectorAll("svg > rect")];
  expect(bars.map((bar) => Number(bar.getAttribute("height")))).toEqual([96, 48, 0]);
  expect(bars.map((bar) => bar.getAttribute("class")?.split(" ")[0])).toEqual([
    "fill-ink-2",
    "stroke-pick",
    "fill-ink-2",
  ]);
  expect(bars[1]?.getAttribute("fill")).toMatch(/^url\(#/);
});

// Guards: the line losing its ringed dot at today, or Pochi's markers drawn like the rest.
it("GrowthLine labels both ends, rings today and marks a pick with a diamond", () => {
  const { container } = render(
    <GrowthLine data={points.map((p, i) => ({ ...p, pick: i === 1 }))}>Growth</GrowthLine>,
  );
  expect(container.querySelectorAll("circle")).toHaveLength(1);
  expect(container.querySelectorAll("svg rect[transform^='rotate(45']")).toHaveLength(1);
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
  expect(keep?.getAttribute("class")).toContain("fill-ink-1");
  expect(keep?.getAttribute("width")).toBe("160");
  expect(canGo?.getAttribute("fill")).toMatch(/^url\(#.+\)$/);
  expect(canGo?.getAttribute("width")).toBe("120");
});

// Guards: boxes a keyboard user cannot reach or a screen reader cannot name, and a pick that is only a stripe.
it("SenderMap boxes are named buttons that select their sender from the keyboard", async () => {
  const onSelect = vi.fn();
  const user = userEvent.setup();
  render(
    <SenderMap senders={senders} onSelect={onSelect} describeSmaller={describeSmaller}>
      Emails by sender
    </SenderMap>,
  );
  const map = document.querySelector('[data-slot="sender-map"]') as HTMLElement;
  const boxes = within(map).getAllByRole("button");
  expect(boxes).toHaveLength(3);
  expect(screen.getByRole("button", { name: /^Local Post\s*163 emails$/ })).toBe(boxes[0]);
  expect(
    screen.getByRole("button", { name: /^Pixel Journal\s*41 emails\s*Pochi would leave it$/ }),
  ).toBe(boxes[1]);
  expect(boxes[1]?.getAttribute("data-pick")).toBe("true");
  await user.tab();
  await user.tab();
  expect(document.activeElement).toBe(boxes[1]);
  await user.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledWith("b");
});

const longTail = (length: number, biggest: number) =>
  Array.from({ length }, (_, index) => {
    const count = Math.max(1, Math.round(biggest / (index + 1) ** 1.1));
    return { id: `s${index}`, label: `Sender ${index + 1}`, count, countLabel: `${count} emails` };
  });

const boxesOf = (container: HTMLElement) => within(container).queryAllByRole("button");
const smallerBox = (container: HTMLElement) =>
  container.querySelector('[data-slot="sender-smaller"]');

// Guards: 500 senders becoming 500 unreadable slivers, or the grouped box losing emails from the total.
it("SenderMap groups the long tail into one box and keeps every email and sender accounted for", () => {
  const all = longTail(500, 18000);
  const { container } = render(
    <SenderMap senders={all} onSelect={() => {}} describeSmaller={describeSmaller}>
      Senders
    </SenderMap>,
  );
  const buttons = boxesOf(container);
  expect(buttons.length).toBeGreaterThan(5);
  expect(buttons.length).toBeLessThanOrEqual(20);
  const shownEmails = buttons.reduce(
    (sum, box) =>
      sum + Number(box.querySelectorAll(":scope > span > span")[1]?.textContent?.split(" ")[0]),
    0,
  );
  const allEmails = all.reduce((sum, s) => sum + s.count, 0);
  expect(smallerBox(container)?.textContent).toBe(
    `${all.length - buttons.length} smaller senders${allEmails - shownEmails} emails`,
  );
  expect(container.querySelectorAll("tbody tr")).toHaveLength(500);
});

// Guards: a mailbox of 15 emails getting a pointless "smaller senders" box, or a lone straggler grouped by itself.
it("SenderMap groups nothing when every sender fits, and never groups a single sender", () => {
  const few = render(
    <SenderMap senders={longTail(5, 15)} onSelect={() => {}} describeSmaller={describeSmaller}>
      Senders
    </SenderMap>,
  );
  expect(boxesOf(few.container)).toHaveLength(5);
  expect(smallerBox(few.container)).toBeNull();
  const one = render(
    <SenderMap
      senders={[
        { id: "a", label: "A", count: 500, countLabel: "500" },
        { id: "b", label: "B", count: 500, countLabel: "500" },
        { id: "c", label: "C", count: 1, countLabel: "1" },
      ]}
      onSelect={() => {}}
      describeSmaller={describeSmaller}
    >
      Senders
    </SenderMap>,
  );
  expect(boxesOf(one.container)).toHaveLength(3);
  expect(smallerBox(one.container)).toBeNull();
});

// Guards: a six-digit count overflowing its box, or the full count lost for screen readers.
it("SenderMap shows a compact count and keeps the full one for assistive technology", () => {
  const { container } = render(
    <SenderMap
      senders={[{ id: "a", label: "Big Sender", count: 128400, countLabel: "128,400 emails" }]}
      onSelect={() => {}}
      describeSmaller={describeSmaller}
      locale="en"
    >
      Senders
    </SenderMap>,
  );
  const box = boxesOf(container)[0];
  expect(box?.querySelector('[aria-hidden="true"]')?.textContent).toBe("128.4K");
  expect(box?.textContent).toContain("128,400 emails");
});

it("SenderMap with no senders draws no box and an empty table", () => {
  const { container } = render(
    <SenderMap senders={[]} onSelect={() => {}} describeSmaller={describeSmaller}>
      Senders
    </SenderMap>,
  );
  expect(boxesOf(container)).toHaveLength(0);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
});

const extremes = [
  ["empty", []],
  ["one point", [{ label: "Today", value: 15, valueLabel: "15" }]],
  ["all zero", [0, 0, 0].map((value, i) => ({ label: `m${i}`, value, valueLabel: "0" }))],
  ["flat", [7, 7, 7].map((value, i) => ({ label: `m${i}`, value, valueLabel: "7" }))],
  ["huge range", [3, 128400, 1e9].map((value, i) => ({ label: `m${i}`, value, valueLabel: "x" }))],
  [
    "bad numbers",
    [Number.NaN, -4, Number.POSITIVE_INFINITY].map((value, i) => ({
      label: `m${i}`,
      value,
      valueLabel: "x",
    })),
  ],
  [
    "sixty bars",
    Array.from({ length: 60 }, (_, i) => ({ label: `w${i}`, value: i, valueLabel: "x" })),
  ],
] as const;

// Guards: NaN, a negative size or an invalid path reaching the SVG when a mailbox is empty, tiny or enormous.
it.each(extremes)("charts stay valid with %s", (_name, data) => {
  const plain = [...data];
  for (const view of [
    <BarChart key="b" data={plain}>
      c
    </BarChart>,
    <Sparkline key="s" data={plain}>
      c
    </Sparkline>,
    <GrowthLine key="g" data={plain}>
      c
    </GrowthLine>,
  ]) {
    const { container, unmount } = render(view);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity|="-\d/);
    unmount();
  }
});

// Guards: a tiny bar vanishing next to a huge one, or many bars squeezed to a negative width.
it("BarChart keeps a small value visible and every bar wide enough", () => {
  const { container } = render(
    <BarChart
      data={[
        { label: "big", value: 128400, valueLabel: "x" },
        { label: "small", value: 3, valueLabel: "x" },
        ...Array.from({ length: 80 }, (_, i) => ({ label: `w${i}`, value: 5, valueLabel: "x" })),
      ]}
    >
      c
    </BarChart>,
  );
  const bars = [...container.querySelectorAll("svg rect")].filter((r) => r.hasAttribute("height"));
  expect(Number(bars[1]?.getAttribute("height"))).toBeGreaterThanOrEqual(2);
  expect(bars.every((bar) => Number(bar.getAttribute("width")) > 0)).toBe(true);
});

// Guards: a sliver of space disappearing, or a dominant share pushing the other segment past the end of the bar.
it("SpaceBar keeps a tiny segment visible and never overflows the bar", () => {
  const { container } = render(
    <SpaceBar
      total={100}
      segments={[
        { label: "Stays", value: 0.01, valueLabel: "1 MB", pattern: "solid" },
        { label: "Can go", value: 99.99, valueLabel: "99 GB", pattern: "hatched" },
        { label: "Over", value: 500, valueLabel: "x", pattern: "solid" },
      ]}
    >
      Space
    </SpaceBar>,
  );
  const [, ...segments] = container.querySelectorAll("svg > rect");
  const widths = segments.map((r) => Number(r.getAttribute("width")));
  const ends = segments.map((r) => Number(r.getAttribute("x")) + Number(r.getAttribute("width")));
  expect(Math.min(...widths)).toBeGreaterThan(7);
  expect(Math.max(...ends)).toBeLessThanOrEqual(400.001);
});

// Guards: Pochi's pick told apart by sage alone (WCAG 1.4.1): a stripe, a diamond or an outline must come with it.
it("marks a pick with a pattern or a shape, not only a color", () => {
  const bar = render(
    <BarChart data={[{ label: "a", value: 5, valueLabel: "5", pick: true }]}>c</BarChart>,
  );
  expect(bar.container.querySelector("svg > rect")?.getAttribute("fill")).toMatch(/^url\(#/);
  const line = render(
    <GrowthLine
      data={[
        { label: "a", value: 1, valueLabel: "1", pick: true },
        { label: "b", value: 2, valueLabel: "2" },
      ]}
    >
      c
    </GrowthLine>,
  );
  expect(line.container.querySelector("svg rect[transform^='rotate(45']")).not.toBeNull();
  const map = render(
    <SenderMap
      senders={[{ id: "a", label: "A", count: 5, countLabel: "5", pick: "pick" }]}
      onSelect={() => {}}
      describeSmaller={describeSmaller}
    >
      c
    </SenderMap>,
  );
  expect(map.container.querySelector('[data-pick="true"] span')?.className).toContain(
    "repeating-linear-gradient",
  );
});
