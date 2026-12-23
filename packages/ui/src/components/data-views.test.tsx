import { BarChart } from "@pochimail/ui/components/bar-chart";
import { GrowthLine } from "@pochimail/ui/components/growth-line";
import { SpaceBar } from "@pochimail/ui/components/space-bar";
import { Sparkline } from "@pochimail/ui/components/sparkline";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

const points = [
  { id: "alerts", label: "Alerts", value: 1412, valueLabel: "1,412 emails" },
  { id: "newsletters", label: "Newsletters", value: 706, valueLabel: "706 emails" },
  { id: "promotions", label: "Promotions", value: 0, valueLabel: "no emails" },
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
        { id: "a", label: "Alerts", value: 400, valueLabel: "1,412 emails", pattern: "archive" },
        {
          id: "n",
          label: "Newsletters",
          value: 300,
          valueLabel: "706 emails",
          pattern: "unsubscribe",
        },
        { id: "p", label: "Promotions", value: 0, valueLabel: "no emails", pattern: "trash" },
      ]}
    >
      Emails by kind
    </SpaceBar>,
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

// Guards: bars scaled to the wrong baseline, an empty period that disappears instead of keeping a tick, or a pick that looks like any other bar.
it("BarChart draws the largest bar at full height, a tick for zero, and a pick striped and outlined", () => {
  const { container } = render(
    <BarChart data={points.map((p, i) => ({ ...p, pick: i === 1 }))}>Emails by kind</BarChart>,
  );
  const bars = [...container.querySelectorAll("svg > rect")];
  expect(bars.map((bar) => Number(bar.getAttribute("height")))).toEqual([96, 48, 3]);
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

// Guards: two acts drawn alike, so the bar cannot be read without color.
it("SpaceBar draws every act its own way, on screen and in forced colors, sized by its share", () => {
  const acts = ["archive", "unsubscribe", "trash", "canGo", "call", "stays", "kept"] as const;
  const { container } = render(
    <SpaceBar
      total={1000}
      segments={acts.map((act) => ({
        id: act,
        label: act,
        value: 100,
        valueLabel: "100",
        pattern: act,
      }))}
    >
      Space
    </SpaceBar>,
  );
  const look = (rect: Element, forced: boolean) => {
    const classes = (element: Element | null | undefined) =>
      (element?.getAttribute("class") ?? "")
        .split(" ")
        .filter((name) => name.startsWith("forced-colors:") === forced)
        .join(" ");
    const id = rect.getAttribute("fill")?.match(/^url\(#(.+)\)$/)?.[1];
    const pattern = id ? container.querySelector(`pattern[id="${id}"]`) : null;
    return [
      classes(rect),
      rect.getAttribute("stroke-dasharray"),
      pattern?.getAttribute("patternTransform"),
      ...[...(pattern?.children ?? [])].map(classes),
    ].join("|");
  };
  const segments = [...container.querySelectorAll("svg > rect[data-pattern]")];
  expect(segments.map((rect) => rect.getAttribute("data-pattern"))).toEqual([...acts]);
  expect(new Set(segments.map((rect) => look(rect, false))).size).toBe(acts.length);
  expect(new Set(segments.map((rect) => look(rect, true))).size).toBe(acts.length);
  expect(segments[0]?.closest<HTMLElement>("[data-segment]")?.style.flexBasis).toBe("10%");
});

const extremes = [
  ["empty", []],
  ["one point", [{ id: "today", label: "Today", value: 15, valueLabel: "15" }]],
  [
    "all zero",
    [0, 0, 0].map((value, i) => ({ id: `m${i}`, label: `m${i}`, value, valueLabel: "0" })),
  ],
  ["flat", [7, 7, 7].map((value, i) => ({ id: `m${i}`, label: `m${i}`, value, valueLabel: "7" }))],
  [
    "huge range",
    [3, 128400, 1e9].map((value, i) => ({ id: `m${i}`, label: `m${i}`, value, valueLabel: "x" })),
  ],
  [
    "bad numbers",
    [Number.NaN, -4, Number.POSITIVE_INFINITY].map((value, i) => ({
      id: `m${i}`,
      label: `m${i}`,
      value,
      valueLabel: "x",
    })),
  ],
  [
    "sixty bars",
    Array.from({ length: 60 }, (_, i) => ({
      id: `w${i}`,
      label: `w${i}`,
      value: i,
      valueLabel: "x",
    })),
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
        { id: "big", label: "big", value: 128400, valueLabel: "x" },
        { id: "small", label: "small", value: 3, valueLabel: "x" },
        ...Array.from({ length: 80 }, (_, i) => ({
          id: `w${i}`,
          label: `w${i}`,
          value: 5,
          valueLabel: "x",
        })),
      ]}
    >
      c
    </BarChart>,
  );
  const bars = [...container.querySelectorAll("svg rect")].filter((r) => r.hasAttribute("height"));
  expect(Number(bars[1]?.getAttribute("height"))).toBeGreaterThanOrEqual(2);
  expect(bars.every((bar) => Number(bar.getAttribute("width")) > 0)).toBe(true);
});

// Guards: a sliver of space disappearing, a dominant share pushing the rest past the end, or an empty mailbox drawing NaN.
it("SpaceBar keeps a tiny segment visible, never overflows and stays valid when empty", () => {
  const { container } = render(
    <SpaceBar
      total={100}
      segments={[
        { id: "s", label: "Stays", value: 0.01, valueLabel: "1 MB", pattern: "stays" },
        { id: "g", label: "Can go", value: 99.99, valueLabel: "99 GB", pattern: "canGo" },
        { id: "o", label: "Over", value: 500, valueLabel: "x", pattern: "stays" },
      ]}
    >
      Space
    </SpaceBar>,
  );
  const segments = [...container.querySelectorAll<HTMLElement>("[data-segment]")];
  const shares = segments.map((segment) => Number.parseFloat(segment.style.flexBasis));
  expect(segments.every((segment) => segment.classList.contains("min-w-0.75"))).toBe(true);
  expect(shares.reduce((sum, share) => sum + share, 0)).toBeLessThanOrEqual(100.001);
  const empty = render(
    <SpaceBar
      total={0}
      segments={[{ id: "z", label: "Stays", value: 0, valueLabel: "0", pattern: "stays" }]}
    >
      Space
    </SpaceBar>,
  );
  expect(empty.container.querySelectorAll("[data-segment]")).toHaveLength(0);
  expect(empty.container.innerHTML).not.toMatch(/NaN|Infinity/);
});

// Guards: Pochi's pick told apart by sage alone (WCAG 1.4.1): a stripe, a diamond or an outline must come with it.
it("marks a pick with a pattern or a shape, not only a color", () => {
  const bar = render(
    <BarChart data={[{ id: "a", label: "a", value: 5, valueLabel: "5", pick: true }]}>c</BarChart>,
  );
  expect(bar.container.querySelector("svg > rect")?.getAttribute("fill")).toMatch(/^url\(#/);
  const line = render(
    <GrowthLine
      data={[
        { id: "a", label: "a", value: 1, valueLabel: "1", pick: true },
        { id: "b", label: "b", value: 2, valueLabel: "2" },
      ]}
    >
      c
    </GrowthLine>,
  );
  expect(line.container.querySelector("svg rect[transform^='rotate(45']")).not.toBeNull();
});
