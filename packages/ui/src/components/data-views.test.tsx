import { BarChart } from "@pochimail/ui/components/bar-chart";
import { GrowthLine } from "@pochimail/ui/components/growth-line";
import { SenderMap } from "@pochimail/ui/components/sender-map";
import { SpaceBar } from "@pochimail/ui/components/space-bar";
import { Sparkline } from "@pochimail/ui/components/sparkline";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

const points = [
  { id: "alerts", label: "Alerts", value: 1412, valueLabel: "1,412 emails" },
  { id: "newsletters", label: "Newsletters", value: 706, valueLabel: "706 emails" },
  { id: "promotions", label: "Promotions", value: 0, valueLabel: "no emails" },
];

const senders = [
  { id: "a", label: "Local Post", value: 163, valueLabel: "163 emails" },
  {
    id: "b",
    label: "Pixel Journal",
    value: 41,
    valueLabel: "41 emails, Pochi would leave it",
    pick: true,
  },
  { id: "c", label: "Slow Digest", value: 21, valueLabel: "21 emails" },
];

const smaller = {
  id: "smaller",
  label: "35 smaller senders",
  value: 112,
  valueLabel: "112 emails",
};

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

// Guards: two acts drawn alike, so the bar cannot be read without color.
it("SpaceBar draws every act its own way, on screen and in forced colors, sized by its share", () => {
  const acts = ["archive", "unsubscribe", "trash", "call", "stays", "kept"] as const;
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
  expect(segments[0]?.getAttribute("width")).toBe("40");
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
  expect(boxes).toHaveLength(3);
  expect(screen.getByRole("button", { name: /^Local Post\s*163 emails$/ })).toBe(boxes[0]);
  expect(
    screen.getByRole("button", { name: /^Pixel Journal\s*41 emails, Pochi would leave it$/ }),
  ).toBe(boxes[1]);
  expect(boxes[1]?.getAttribute("data-pick")).toBe("true");
  await user.tab();
  await user.tab();
  expect(document.activeElement).toBe(boxes[1]);
  await user.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledWith("b");
});

// Guards: the grouped box being a label nobody can open, or its picks and emails lost from the box and the table.
// Guards: a truncated box name with no way to read it in full, or the open sender not marked on the map.
it("SenderMap boxes carry their full name as a title and mark the selected sender as pressed", () => {
  render(
    <SenderMap senders={senders.map((s, i) => ({ ...s, selected: i === 0 }))} onSelect={() => {}}>
      Emails by sender
    </SenderMap>,
  );
  const boxes = within(
    document.querySelector('[data-slot="sender-map"]') as HTMLElement,
  ).getAllByRole("button");
  expect(boxes.map((b) => b.getAttribute("title"))).toEqual(senders.map((s) => s.label));
  expect(boxes.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
});

// Guards: a click on the tail box that switches away from the map instead of opening a sender.
it("SenderMap's tail box only shows its own words and picks, and has a row in the table", () => {
  const onSelect = vi.fn();
  render(
    <SenderMap senders={senders} smaller={{ ...smaller, picks: "6 picks" }} onSelect={onSelect}>
      Senders
    </SenderMap>,
  );
  const box = document.querySelector('[data-slot="sender-smaller"]');
  expect(box?.textContent).toBe("35 smaller senders112 emails6 picks");
  expect(screen.queryByRole("button", { name: /smaller/ })).toBeNull();
  expect(screen.getAllByRole("rowheader").map((row) => row.textContent)).toEqual([
    "Local Post",
    "Pixel Journal",
    "Slow Digest",
    "35 smaller senders",
  ]);
  const row = screen.getByRole("rowheader", { name: "35 smaller senders" }).closest("tr");
  expect([...(row?.querySelectorAll("td") ?? [])].map((cell) => cell.textContent)).toEqual([
    "112 emails",
    "6 picks",
  ]);
});

// Guards: a box that adds words of its own: the map shows what the app gives it and nothing else.
it("SenderMap shows the given words and no tail box without a tail", () => {
  const { container } = render(
    <SenderMap senders={senders} onSelect={() => {}}>
      Senders
    </SenderMap>,
  );
  expect(container.querySelector('[data-slot="sender-smaller"]')).toBeNull();
  expect(
    within(container)
      .getAllByRole("button")
      .map((box) => box.textContent),
  ).toEqual([
    "Local Post163 emails",
    "Pixel Journal41 emails, Pochi would leave it",
    "Slow Digest21 emails",
  ]);
});

// Guards: a box area that is not its count, or a lost sender among hundreds of boxes.
it("SenderMap draws a box for every sender it is given and keys them by id", () => {
  const many = Array.from({ length: 200 }, (_, index) => ({
    id: `s${index}`,
    label: "Same name",
    value: 200 - index,
    valueLabel: `${200 - index} emails`,
  }));
  const { container } = render(
    <SenderMap senders={many} onSelect={() => {}}>
      Senders
    </SenderMap>,
  );
  expect(within(container).getAllByRole("button")).toHaveLength(200);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(200);
});

it("SenderMap with no senders draws no box and an empty table", () => {
  const { container } = render(
    <SenderMap senders={[]} onSelect={() => {}}>
      Senders
    </SenderMap>,
  );
  expect(within(container).queryAllByRole("button")).toHaveLength(0);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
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

// Guards: a sliver of space disappearing, or a dominant share pushing the other segment past the end of the bar.
it("SpaceBar keeps a tiny segment visible and never overflows the bar", () => {
  const { container } = render(
    <SpaceBar
      total={100}
      segments={[
        { id: "s", label: "Stays", value: 0.01, valueLabel: "1 MB", pattern: "stays" },
        { id: "g", label: "Can go", value: 99.99, valueLabel: "99 GB", pattern: "trash" },
        { id: "o", label: "Over", value: 500, valueLabel: "x", pattern: "stays" },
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
  const map = render(
    <SenderMap
      senders={[{ id: "a", label: "A", value: 5, valueLabel: "5", pick: true }]}
      onSelect={() => {}}
    >
      c
    </SenderMap>,
  );
  const stripes = map.container.querySelector('[data-pick="true"] svg rect');
  expect(stripes?.getAttribute("fill")).toMatch(/^url\(#.+\)$/);
});
