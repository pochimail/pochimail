import { describe, expect, it } from "vitest";
import {
  accountRows,
  growthView,
  type MailboxData,
  mailboxFigures,
  monthlyPace,
  sharesOf,
  typeRows,
} from "./mailbox-view.ts";
import type { OverviewData } from "./overview-state.ts";

const months = (count: number) =>
  Array.from({ length: count }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);
const zeros = (count: number) => Array.from({ length: count }, () => 0);

const mailbox = (
  monthly: Partial<Record<MailboxData["types"][number]["type"], number[]>>,
  totals: Partial<Record<MailboxData["types"][number]["type"], [number, number]>> = {},
  window = 12,
): MailboxData => ({
  months: months(window),
  types: (["personal", "transactional", "notification", "newsletter", "promotion"] as const).map(
    (type) => {
      const series = monthly[type] ?? zeros(window);
      const sum = series.reduce((a, b) => a + b, 0);
      const [emails, handled] = totals[type] ?? [sum, 0];
      return { type, emails, handled, monthly: series };
    },
  ),
  accounts: [],
});

const overview: OverviewData = {
  scanned: 0,
  toReview: 0,
  waiting: 0,
  deadlines: 0,
  important: 0,
  oldestWaitingDays: 0,
  cleanable: [],
  figures: {
    archived: 0,
    savedCount: 0,
    savedSize: 0,
    deletableSize: 0,
    unsubscribed: 0,
    totalSize: 0,
  },
};

describe("sharesOf", () => {
  // Guards: a share that exists reading 0%, or one short of the whole reading 100%.
  it("never rounds a real share to 0% or an incomplete one to 100%", () => {
    expect(sharesOf([1], 100_000)).toEqual([1]);
    expect(sharesOf([99_999], 100_000)).toEqual([99]);
    expect(sharesOf([5], 5)).toEqual([100]);
    expect(sharesOf([0], 5)).toEqual([0]);
    expect(sharesOf([3], 0)).toEqual([0]);
    expect(sharesOf([1], 3)).toEqual([33]);
  });

  // Guards: two rounded shares of one total adding up to 101% or more.
  it("never adds up to more than 100%", () => {
    expect(sharesOf([505, 495], 1000)).toEqual([50, 50]);
    expect(sharesOf([335, 335, 330], 1000).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
    expect(sharesOf([1, 999], 1000)).toEqual([1, 99]);
  });
});

describe("growthView", () => {
  const points = (data: MailboxData) => {
    const view = growthView(data);
    return view.kind === "line" ? view.points : [];
  };

  // Guards: the growth line ending at a different total than the figure above it.
  it("ends at today's total and subtracts what arrived after each month", () => {
    const series = points(mailbox({ notification: [0, 5, 0, 10] }, {}, 4));
    expect(series.map((point) => point.value)).toEqual([5, 5, 15]);
  });

  // Guards: two years of zeros before a new account's first mail flattening its chart.
  it("starts at the first month with mail", () => {
    const series = points(mailbox({ promotion: [...zeros(10), 4, 6] }));
    expect(series.map((point) => point.month)).toEqual(["2026-11", "2026-12"]);
    expect(series.map((point) => point.value)).toEqual([4, 10]);
  });

  // Guards: an account whose mail all arrived in one month drawing a lone dot in an empty chart.
  it("says the mailbox is young when only one month has mail", () => {
    expect(growthView(mailbox({ promotion: [...zeros(11), 15] }))).toEqual({ kind: "young" });
  });

  // Guards: mail older than the window dropping out of the total, so the line starts at 0.
  it("starts above zero when most mail is older than the window", () => {
    const series = points(mailbox({ promotion: [...zeros(11), 2] }, { promotion: [1002, 0] }));
    expect(series).toHaveLength(12);
    expect(series[0]?.value).toBe(1000);
    expect(series.at(-1)?.value).toBe(1002);
  });

  // Guards: an empty mailbox drawing a line.
  it("has nothing to show without mail", () => {
    expect(growthView(mailbox({}))).toEqual({ kind: "none" });
  });

  // Guards: all mail older than the window drawing a full-height slab as if it were growth.
  it("says it is flat when nothing arrived in the window", () => {
    expect(growthView(mailbox({}, { newsletter: [500, 0] }))).toEqual({ kind: "flat" });
  });
});

describe("monthlyPace", () => {
  // Guards: a pace averaged over the empty months before the account existed.
  it("averages over the months since the first mail, at most a year", () => {
    expect(monthlyPace(mailbox({ notification: [...zeros(8), 10, 20, 30, 40] }))).toBe(25);
    expect(
      monthlyPace(mailbox({ notification: Array.from({ length: 24 }, () => 10) }, {}, 24)),
    ).toBe(10);
  });

  // Guards: "About 15 emails a month" claimed from a single month.
  it("is 0 with fewer than two months, or without arrivals", () => {
    expect(monthlyPace(mailbox({ promotion: [...zeros(11), 15] }))).toBe(0);
    expect(monthlyPace(mailbox({}))).toBe(0);
  });
});

describe("typeRows", () => {
  const data = mailbox(
    {
      newsletter: [...zeros(10), 100, 140],
      personal: [...zeros(10), 5, 7],
      promotion: [...zeros(10), 20, 20],
    },
    { newsletter: [1000, 380], promotion: [40, 0], personal: [12, 0] },
  );
  const rows = typeRows(data, {
    ...overview,
    cleanable: [
      { category: "newsletter", count: 530, size: 0 },
      { category: "promotion", count: 40, size: 0 },
    ],
  });

  // Guards: rows in an arbitrary order, so the biggest type is not first.
  it("orders types by emails, the fixed order breaking ties", () => {
    expect(rows.map((row) => row.type)).toEqual([
      "newsletter",
      "promotion",
      "personal",
      "transactional",
      "notification",
    ]);
  });

  // Guards: shares computed from the wrong totals.
  it("gives each cleanable type its shares of its own emails", () => {
    expect(rows[0]).toMatchObject({ cleanable: true, canGoPercent: 53, handledPercent: 38 });
    expect(rows[1]).toMatchObject({ canGoPercent: 100, handledPercent: 0 });
  });

  // Guards: a row reading 109% because can go and handled were taken from different totals.
  it("keeps can go and handled within the type's emails", () => {
    const [row] = typeRows(data, {
      ...overview,
      cleanable: [{ category: "newsletter", count: 900, size: 0 }],
    });
    expect(row?.type).toBe("newsletter");
    expect((row?.canGoPercent ?? 0) + (row?.handledPercent ?? 0)).toBeLessThanOrEqual(100);
    expect(row).toMatchObject({ canGoPercent: 62, handledPercent: 38 });
  });

  // Guards: Personal getting a clean-up share, against ADR 0016.
  it("gives types Pochi does not clean no shares", () => {
    expect(rows.find((row) => row.type === "personal")).toMatchObject({
      cleanable: false,
      canGoPercent: 0,
      handledPercent: 0,
    });
  });

  // Guards: a flat line drawn for a type that received nothing in two years.
  it("has no trend for a type with no arrivals in the window", () => {
    expect(rows.find((row) => row.type === "transactional")?.trend).toEqual([]);
  });

  // Guards: trends that do not line up with the growth line's months.
  it("cuts every trend at the same first month", () => {
    expect(
      new Set(rows.filter((row) => row.trend.length > 0).map((row) => row.trend.length)),
    ).toEqual(new Set([12]));
    expect(rows[0]?.trend.slice(-2).map((point) => point.value)).toEqual([100, 140]);
  });
});

describe("mailboxFigures", () => {
  // Guards: can-go space past the whole mailbox, or the headline counting stored mail instead of classified mail.
  it("sums what can go, never past the mailbox size, and counts the classified emails", () => {
    const figures = mailboxFigures(
      {
        ...overview,
        scanned: 1500,
        waiting: 4,
        cleanable: [
          { category: "newsletter", count: 300, size: 700 },
          { category: "promotion", count: 100, size: 600 },
        ],
        figures: { ...overview.figures, totalSize: 1000 },
      },
      mailbox({ newsletter: [...zeros(11), 600], promotion: [...zeros(11), 400] }),
    );
    expect(figures).toEqual({
      emails: 1000,
      size: 1000,
      canGoEmails: 400,
      canGoSize: 1000,
      waiting: 4,
    });
  });
});

describe("accountRows", () => {
  // Guards: an account row without a name, or one the person no longer has.
  it("names each account and drops one that is gone", () => {
    const data: MailboxData = {
      ...mailbox({}),
      accounts: [
        { accountId: "a", emails: 3, size: 10 },
        { accountId: "b", emails: 9, size: 20 },
        { accountId: "gone", emails: 1, size: 1 },
      ],
    };
    expect(
      accountRows(data, [
        { id: "a", displayName: "ann@example.test" },
        { id: "b", displayName: "ann@work.example.test" },
      ]).map((row) => row.name),
    ).toEqual(["ann@work.example.test", "ann@example.test"]);
  });
});
