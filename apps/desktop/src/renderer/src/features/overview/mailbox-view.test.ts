import { describe, expect, it } from "vitest";
import { ledgerFigures, ledgerRows, type MailboxData } from "./mailbox-view.ts";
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
  figures: {
    archived: 0,
    savedCount: 0,
    savedSize: 0,
    deletableSize: 0,
    unsubscribed: 0,
    totalSize: 0,
    mailboxSize: 0,
  },
};

const counts = { personal: 12, transactional: 0, notification: 0, newsletter: 620, promotion: 40 };

describe("ledgerRows", () => {
  const data = mailbox(
    {
      newsletter: [...zeros(8), 0, 0, 100, 140],
      personal: [...zeros(10), 5, 7],
      promotion: [...zeros(10), 20, 20],
    },
    { newsletter: [1000, 380], promotion: [40, 0], personal: [12, 0] },
  );
  const rows = ledgerRows(data, counts);

  // Guards: a ledger row disagreeing with the sidebar, which counts the mail still in the mailbox.
  it("counts each type as the sidebar does, the largest first and the fixed order breaking ties", () => {
    expect(rows.map((row) => [row.type, row.emails])).toEqual([
      ["newsletter", 620],
      ["promotion", 40],
      ["personal", 12],
      ["transactional", 0],
      ["notification", 0],
    ]);
  });

  // Guards: a flat line drawn for a type that received nothing in two years.
  it("has no trend for a type with no arrivals in the window", () => {
    expect(rows.find((row) => row.type === "transactional")?.trend).toEqual([]);
  });

  // Guards: trends that start at different months, so the lines cannot be compared.
  it("starts every trend at the first month with mail", () => {
    const young = ledgerRows(
      mailbox({ newsletter: [...zeros(10), 3, 4], promotion: [...zeros(11), 2] }),
      counts,
    );
    expect(
      new Set(young.filter((row) => row.trend.length > 0).map((row) => row.trend.length)),
    ).toEqual(new Set([2]));
    expect(rows[0]?.trend.slice(-2).map((point) => point.value)).toEqual([100, 140]);
  });
});

describe("ledgerFigures", () => {
  // Guards: a headline that disagrees with its rows, archived or trashed space counted as staying, or can-go space past the mailbox.
  it("sums the rows, sizes only the mail still in the mailbox, and caps what can go at it", () => {
    const figures = ledgerFigures(
      {
        ...overview,
        scanned: 1500,
        figures: { ...overview.figures, totalSize: 1500, mailboxSize: 1000 },
      },
      [
        {
          type: "promotion",
          act: "trash",
          senders: 1,
          unsubscribable: 0,
          emails: 9,
          sizeBytes: 5000,
        },
      ],
      ledgerRows(mailbox({}), counts),
    );
    expect(figures).toEqual({ emails: 672, size: 1000, canGoSize: 1000 });
  });
});
