// @vitest-environment jsdom
import { monthsEnding } from "@pochimail/cleanup/policies/mailbox-months";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { App } from "../../app/app.tsx";
import { createAppRouter } from "../../router.tsx";

afterEach(cleanup);

type Overview = OutputOf<"overview.get">;
type Mailbox = OutputOf<"overview.mailbox">;
const NOW = new Date("2026-12-04T12:00:00Z");
const MONTHS = monthsEnding(NOW, 24);
const zeros = () => MONTHS.map(() => 0);

const empty: Overview = {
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
const sorted: Overview = {
  scanned: 1000,
  toReview: 10,
  waiting: 7,
  deadlines: 1,
  important: 2,
  oldestWaitingDays: 9,
  cleanable: [
    { category: "newsletter", count: 300, size: 52_000_000 },
    { category: "notification", count: 120, size: 3_000_000 },
  ],
  figures: { ...empty.figures, totalSize: 640_000_000 },
};
const quiet: Overview = {
  ...empty,
  scanned: 40,
  figures: { ...empty.figures, totalSize: 9_000_000 },
};

/** A mailbox where each type arrives evenly over the window, so the dashboard has something to draw. */
const mailboxOf = (
  emails: Record<string, number>,
  handled: Record<string, number> = {},
): Mailbox => ({
  months: MONTHS,
  types: (["personal", "transactional", "notification", "newsletter", "promotion"] as const).map(
    (type) => ({
      type,
      emails: emails[type] ?? 0,
      handled: handled[type] ?? 0,
      monthly: MONTHS.map(() => Math.floor((emails[type] ?? 0) / MONTHS.length)),
    }),
  ),
  accounts: [
    {
      accountId: "a1",
      emails: Object.values(emails).reduce((a, b) => a + b, 0),
      size: 640_000_000,
    },
  ],
});
const sortedMailbox = mailboxOf(
  { personal: 100, notification: 400, newsletter: 400, promotion: 100 },
  {
    newsletter: 100,
  },
);

type Fixtures = {
  overviews: Record<string, Overview>;
  mailboxes?: Record<string, Mailbox>;
  /** The dashboard cannot be read until a test lets it. */
  failMailbox?: boolean;
};

const setup = (
  initial: Fixtures,
  path = "/overview",
  locale?: "en" | "fr" | "ja",
  noAccounts = false,
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const state = {
    overviews: structuredClone(initial.overviews),
    mailboxes: structuredClone(initial.mailboxes ?? {}),
    asked: [] as (string | undefined)[],
    mailboxAsked: 0,
    /** Whether the log holds an entry: Pochi has acted before. */
    history: true,
    failActivity: false,
    jobs: [] as OutputOf<"scan.status">,
    failOverview: false,
    failMailbox: initial.failMailbox ?? false,
    noAccounts,
    stopped: 0,
    emitters: new Map<string, ((e: EventOf<"scan.progress">) => void)[]>(),
    progress: async (event: EventOf<"scan.progress">) => {
      await waitFor(() => expect(state.emitters.has(event.accountId)).toBe(true));
      for (const emit of state.emitters.get(event.accountId) ?? []) emit(event);
    },
  };
  serveRpc(fromDomPort(port2), {
    procedures: {
      "review.senders": () => ({ total: 0, items: [], nextCursor: null }),
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () =>
        state.noAccounts
          ? []
          : [
              { id: "a1", provider: "google" as const, displayName: "ann@example.test" },
              { id: "a2", provider: "microsoft" as const, displayName: "ann@work.example.test" },
            ],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": ({ accountIds }) => state.jobs.filter((j) => accountIds.includes(j.accountId)),
      "overview.get": ({ accountId }) => {
        state.asked.push(accountId);
        if (state.failOverview) throw new Error("down");
        return state.overviews[accountId ?? "all"] ?? empty;
      },
      "overview.mailbox": ({ accountId }) => {
        state.mailboxAsked++;
        if (state.failMailbox) throw new Error("down");
        return (
          state.mailboxes[accountId ?? "all"] ??
          mailboxOf({ notification: (state.overviews[accountId ?? "all"] ?? empty).scanned })
        );
      },
      "activity.started": () => {
        if (state.failActivity) throw new Error("down");
        return { started: state.history };
      },
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
        ...(locale !== undefined ? { locale } : {}),
      }),
    },
    subscriptions: {
      "app.events": () => undefined,
      "scan.progress": ({ accountId }, emit) => {
        state.emitters.set(accountId, [...(state.emitters.get(accountId) ?? []), emit]);
        return () => {
          state.stopped++;
        };
      },
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return Object.assign(state, { router });
};

const LEAD = "Start with the people waiting on you. The oldest has waited 9 days.";

const rowButton = (sentence: string | RegExp) => {
  const row = screen
    .getAllByText(sentence)
    .map((node) => node.closest("li"))
    .find((item) => item !== null);
  if (row === null || row === undefined) throw new Error(`No row for ${sentence}`);
  return within(row).getByRole("button");
};

describe("Today", () => {
  // Guards: three overlapping blocks (plan, attention, clean up) coming back instead of one ranked list.
  it("shows Pochi's line and one ranked plan list: people first, then clean-ups, each with its reason and action", async () => {
    setup({ overviews: { all: sorted } });
    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    expect(await screen.findByText(LEAD)).toBeTruthy();
    // Pochi speaks the lead row's own count, not a count of rows.
    expect(screen.getAllByText("7 people are waiting on you")).toHaveLength(2);

    const main = within(screen.getByRole("main"));
    expect(main.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Pochi’s plan",
    ]);
    const rows = main.getAllByRole("listitem").map((row) => row.textContent ?? "");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toContain("7 people are waiting on you");
    expect(rows[0]).toContain("The oldest has waited 9 days");
    expect(rows[1]).toContain("1 email mentions a deadline");
    expect(rows[2]).toContain("2 emails are from people you often reply to");
    expect(rows[3]).toContain("Archive 120 alert emails");
    expect(rows[3]).toContain("3 MB");
    expect(rows[4]).toContain("Unsubscribe from 300 newsletters");
    expect(main.getByRole("button", { name: "Review newsletters" })).toBeTruthy();
  });

  // Guards: the old "What I've done" ledger staying on Overview, now that Activity owns history.
  it("no longer shows what Pochi has done", async () => {
    setup({ overviews: { all: sorted } });
    await screen.findByText(LEAD);
    expect(screen.queryByText("What I’ve done")).toBeNull();
    expect(screen.queryByText("emails archived")).toBeNull();
  });

  // Guards: a first view with a list of equal rows and no single place to begin.
  it("before Pochi has acted, shows one Start here and the rest after it", async () => {
    const state = setup({ overviews: { all: sorted } });
    state.history = false;
    expect(
      await screen.findByText("I read all 1,000 emails. Nothing has changed yet."),
    ).toBeTruthy();
    const start = screen.getByRole("heading", { name: "Start here" }).closest("section");
    expect(start?.textContent).toContain("Archive 120 alert emails");
    expect(
      within(start as HTMLElement).getByRole("button", { name: "Review alerts" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Start here" })).toHaveLength(1);
    const then = screen
      .getByRole("heading", { name: "Then, when you’re ready" })
      .closest("section");
    expect(within(then as HTMLElement).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull();
  });

  // Guards: "Nothing needs you today" or a lead while stored mail has no type yet, and a headline that counts the stored mail.
  it("says it is still sorting, never quiet, while classified mail is behind the stored mail", async () => {
    setup({
      overviews: { all: quiet },
      mailboxes: { all: mailboxOf({ notification: 25 }) },
    });
    expect(await screen.findByText("I’m still sorting 15 emails.")).toBeTruthy();
    expect(screen.queryByText("Nothing needs you today.")).toBeNull();
    cleanup();

    const state = setup({
      overviews: { all: sorted },
      mailboxes: { all: mailboxOf({ notification: 640 }) },
    });
    state.history = false;
    expect(await screen.findByText("I’m still sorting 360 emails.")).toBeTruthy();
    expect(screen.queryByText(/Nothing has changed yet/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Start here" })).toBeTruthy();
    cleanup();

    setup({ overviews: { all: sorted }, mailboxes: { all: mailboxOf({ notification: 640 }) } });
    expect(await screen.findByText("I’m still sorting 360 emails.")).toBeTruthy();
    expect(screen.queryByText(LEAD)).toBeNull();
    expect(within(screen.getByRole("main")).getAllByRole("listitem")).toHaveLength(5);
  });

  // Guards: a failed read of the log claiming "nothing has changed yet".
  it("falls back to the plan, not the first-time line, when the log cannot be read", async () => {
    const state = setup({ overviews: { all: sorted } });
    state.failActivity = true;
    expect(await screen.findByText(LEAD, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText(/Nothing has changed yet/)).toBeNull();
  });

  // Guards: an empty plan list under Pochi on a quiet day, and no dashboard where the design puts it.
  it("on a quiet day, says so once and puts the dashboard right under Pochi's line", async () => {
    setup({
      overviews: { all: quiet },
      mailboxes: { all: mailboxOf({ notification: 30, promotion: 10 }) },
    });
    expect(await screen.findByText("Nothing needs you today.")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^(See|Review)/ })).toBeNull();
  });

  // Guards: "Nothing needs you" while a scan is still running and has found no rows yet.
  it("says it is still reading while a scan runs with nothing found", async () => {
    const state = setup({ overviews: { all: quiet } });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 10 }];
    expect(await screen.findByText("I’m still reading your emails.")).toBeTruthy();
    expect(screen.queryByText("Nothing needs you today.")).toBeNull();
  });

  // Guards: a Review button that opens another row's list (and a target that could pre-select an email).
  it("opens its own list for each row, with no email in the target", async () => {
    const user = userEvent.setup();
    const { router } = setup({ overviews: { all: sorted } });
    await screen.findByText(LEAD);
    const cases: readonly (readonly [string, string, string])[] = [
      ["7 people are waiting on you", "/type/personal", "waiting"],
      ["1 email mentions a deadline", "/type/personal", "deadlines"],
      ["2 emails are from people you often reply to", "/type/personal", "important"],
      ["Archive 120 alert emails", "/type/notification", "archive"],
      ["Unsubscribe from 300 newsletters", "/type/newsletter", "unsubscribe"],
    ];
    for (const [sentence, path, review] of cases) {
      await user.click(rowButton(sentence));
      await waitFor(() => expect(router.state.location.pathname).toBe(path));
      expect(router.state.location.search).toMatchObject({ review });
      expect(JSON.stringify(router.state.location.search)).not.toMatch(/@|message|email/iu);
      await user.click(await screen.findByRole("button", { name: "Back to overview" }));
      await screen.findAllByText(sentence);
    }
  });

  // Guards: Start here opening a different list than its own button says.
  it("opens the same list from Start here", async () => {
    const user = userEvent.setup();
    const state = setup({ overviews: { all: sorted } });
    state.history = false;
    await screen.findByRole("heading", { name: "Start here" });
    await user.click(screen.getByRole("button", { name: "Review alerts" }));
    await waitFor(() => expect(state.router.state.location.pathname).toBe("/type/notification"));
    expect(state.router.state.location.search).toMatchObject({ review: "archive" });
  });

  it("asks for the selected account only and answers with its numbers (guards an Overview that ignores the account switcher)", async () => {
    const state = setup(
      {
        overviews: {
          all: sorted,
          a2: { ...empty, scanned: 5, toReview: 2, waiting: 2, oldestWaitingDays: 1 },
        },
      },
      "/overview?account=a2",
    );
    await screen.findAllByText("2 people are waiting on you");
    expect(state.asked).toEqual(["a2"]);
    expect(screen.queryByText(/Unsubscribe from/)).toBeNull();
    expect(within(document.body).getByText("1 account")).toBeTruthy();
  });

  it("changes figures in place when a progress event arrives, without going back to a loading state (guards flicker and stale numbers)", async () => {
    const state = setup({ overviews: { all: sorted } });
    state.jobs = [
      { accountId: "a1", jobId: "j1", status: "running", processed: 500 },
      { accountId: "a2", jobId: "j2", status: "running", processed: 0 },
    ];
    await screen.findAllByText("7 people are waiting on you");
    state.overviews.all = { ...sorted, waiting: 8, toReview: 11 };
    await state.progress({ accountId: "a1", phase: "classifying", processed: 500, total: 1000 });
    await state.progress({ accountId: "a2", phase: "classifying", processed: 0, total: 1000 });
    await waitFor(() => expect(screen.getAllByText("8 people are waiting on you")).toBeTruthy(), {
      timeout: 3000,
    });
    expect(screen.queryByRole("status", { name: "Loading your overview" })).toBeNull();
  });

  it("refetches the figures at most once per second however many events arrive (guards a refetch per event)", async () => {
    const state = setup({ overviews: { all: sorted } });
    await screen.findAllByText("7 people are waiting on you");
    const before = state.asked.length;
    for (let i = 1; i <= 20; i++)
      await state.progress({ accountId: "a1", phase: "classifying", processed: i, total: 100 });
    await new Promise((r) => setTimeout(r, 1300));
    expect(state.asked.length - before).toBeLessThanOrEqual(2);
    expect(state.asked.length - before).toBeGreaterThanOrEqual(1);
  });

  it("stops listening when the screen is left (guards leaked subscriptions after navigating away)", async () => {
    const state = setup({ overviews: { all: sorted } });
    await screen.findAllByText("7 people are waiting on you");
    await waitFor(() => expect(state.emitters.get("a1")?.length).toBeGreaterThan(0));
    cleanup();
    await waitFor(() => expect(state.stopped).toBeGreaterThan(0));
  });
});

describe("states without a plan", () => {
  it("offers a retry when the figures cannot be loaded and recovers (guards skeletons forever after a failed first load)", async () => {
    const user = userEvent.setup();
    const state = setup({ overviews: { all: sorted } });
    state.failOverview = true;
    expect(
      await screen.findByRole(
        "heading",
        { name: "I could not load your overview." },
        { timeout: 5000 },
      ),
    ).toBeTruthy();
    state.failOverview = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findAllByText("7 people are waiting on you")).toBeTruthy();
  });

  it("asks to connect only when no account exists (guards the connect prompt on a connected account)", async () => {
    const state = setup({ overviews: { all: empty } }, "/overview", undefined, true);
    expect(await screen.findByRole("heading", { name: "No emails yet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect an account" })).toBeTruthy();
    expect(state.noAccounts).toBe(true);
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("says it is syncing, with no button of its own, for a connected account with no mail (guards 'Connect an account' after a connect, and a second Scan button)", async () => {
    setup({ overviews: { all: empty } });
    expect(await screen.findByRole("heading", { name: "Syncing your first emails" })).toBeTruthy();
    expect(within(screen.getByRole("main")).queryByRole("button")).toBeNull();
  });
});

describe("Your mailbox", () => {
  // Guards: the dashboard being unreachable, or Pochi's line disappearing with the tab.
  it("opens from the header tab, keeps Pochi's line and puts the choice in the address", async () => {
    const user = userEvent.setup();
    const { router } = setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    await screen.findByText(LEAD);
    expect(screen.queryByRole("heading", { name: "Growth" })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Your mailbox" }));
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    expect(screen.getByText(LEAD)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull();
    expect(router.state.location.search).toMatchObject({ tab: "mailbox" });
    await user.click(screen.getByRole("tab", { name: "Today" }));
    expect(await screen.findByRole("heading", { name: "Pochi’s plan" })).toBeTruthy();
    expect(router.state.location.search).not.toHaveProperty("tab");
  });

  // Guards: a headline that counts the stored mail while the rows and the line count the classified mail.
  it("counts one thing everywhere: the classified emails", async () => {
    setup(
      {
        overviews: { all: { ...sorted, scanned: 1500 } },
        mailboxes: { all: sortedMailbox },
      },
      "/overview?tab=mailbox",
    );
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    const figures = screen.getAllByRole("definition").map((node) => node.textContent);
    expect(figures).toContain("1,000");
    expect(figures).not.toContain("1,500");
    const types = within(
      screen.getByRole("heading", { name: "By type" }).closest("section") as HTMLElement,
    );
    const counted = types
      .getAllByRole("listitem")
      .map((row) =>
        Number((row.textContent ?? "").match(/(\d[\d,]*)/)?.[1]?.replaceAll(",", "") ?? 0),
      );
    expect(counted.reduce((a, b) => a + b, 0)).toBe(1000);
  });

  // Guards: figures, growth, space and the per-type rows missing from the dashboard.
  it("shows the figures, growth, space and one row per type with its shares", async () => {
    setup(
      { overviews: { all: sorted }, mailboxes: { all: sortedMailbox } },
      "/overview?tab=mailbox",
    );
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    expect(screen.getByText("About 40 emails a month")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Space" })).toBeTruthy();
    expect(screen.getByText("can go · 55 MB")).toBeTruthy();
    expect(screen.getByText("640 MB")).toBeTruthy();
    const types = within(
      screen.getByRole("heading", { name: "By type" }).closest("section") as HTMLElement,
    );
    const rows = types.getAllByRole("listitem").map((row) => row.textContent ?? "");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toContain("Alert emails");
    expect(rows[0]).toContain("400");
    expect(rows.find((row) => row.includes("Newsletters"))).toContain("75%");
    expect(rows.find((row) => row.includes("Newsletters"))).toContain("25%");
    expect(rows.find((row) => row.includes("Personal"))).toContain("Not a cleanup list");
  });

  // Guards: a type row that cannot open its section.
  it("opens a type's section from its row", async () => {
    const user = userEvent.setup();
    const { router } = setup(
      { overviews: { all: sorted }, mailboxes: { all: sortedMailbox } },
      "/overview?tab=mailbox",
    );
    await user.click(await screen.findByRole("link", { name: "Newsletters" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/type/newsletter"));
  });

  // Guards: the chart's numbers reaching assistive technology only as a picture.
  it("gives each chart its numbers as a table", async () => {
    setup(
      { overviews: { all: sorted }, mailboxes: { all: sortedMailbox } },
      "/overview?tab=mailbox",
    );
    await screen.findByRole("heading", { name: "Growth" });
    expect(
      screen.getByRole("table", { name: "Emails in your mailbox, month by month" }),
    ).toBeTruthy();
  });

  // Guards: an account breakdown on a single account, or a missing one under All accounts.
  it("lists each account's space only under All accounts", async () => {
    const two: Mailbox = {
      ...sortedMailbox,
      accounts: [
        { accountId: "a1", emails: 700, size: 500_000_000 },
        { accountId: "a2", emails: 300, size: 140_000_000 },
      ],
    };
    setup({ overviews: { all: sorted }, mailboxes: { all: two } }, "/overview?tab=mailbox");
    expect(await screen.findByText("ann@work.example.test")).toBeTruthy();
    const accounts = within(
      screen.getByRole("heading", { name: "Space" }).closest("section") as HTMLElement,
    ).getByRole("list");
    expect(accounts.textContent).toContain("300 emails · 140 MB");
    cleanup();
    setup(
      {
        overviews: { all: sorted, a1: sorted },
        mailboxes: {
          a1: { ...two, accounts: [two.accounts[0] ?? { accountId: "a1", emails: 0, size: 0 }] },
        },
      },
      "/overview?tab=mailbox&account=a1",
    );
    const space = (await screen.findByRole("heading", { name: "Space" })).closest("section");
    expect(within(space as HTMLElement).queryByRole("list")).toBeNull();
  });

  it("offers a retry when the dashboard cannot be read and recovers (guards skeletons forever)", async () => {
    const user = userEvent.setup();
    const state = setup({
      overviews: { all: sorted },
      mailboxes: { all: sortedMailbox },
      failMailbox: true,
    });
    await user.click(await screen.findByRole("tab", { name: "Your mailbox" }));
    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 5000 });
    state.failMailbox = false;
    await user.click(retry);
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
  });
});

describe("the tab", () => {
  // Guards: the tab following the person to other screens, or Overview from the sidebar reopening Your mailbox.
  it("is dropped from the sidebar links, and Overview from the sidebar opens Today", async () => {
    const user = userEvent.setup();
    const { router } = setup(
      { overviews: { all: sorted }, mailboxes: { all: sortedMailbox } },
      "/overview?tab=mailbox",
    );
    await screen.findByRole("heading", { name: "Growth" });
    const nav = within(screen.getByRole("navigation", { name: "Main navigation" }));
    for (const link of nav.getAllByRole("link"))
      expect(link.getAttribute("href")).not.toContain("tab=");
    await user.click(nav.getByRole("link", { name: "Overview" }));
    expect(await screen.findByRole("heading", { name: "Pochi’s plan" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Today" }).getAttribute("aria-selected")).toBe("true");
    expect(router.state.location.search).not.toHaveProperty("tab");
  });

  // Guards: an unknown tab in the address opening an empty panel instead of Today.
  it("opens Today for any value but mailbox", async () => {
    setup({ overviews: { all: sorted } }, "/overview?tab=nonsense");
    expect(await screen.findByRole("heading", { name: "Pochi’s plan" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Today" }).getAttribute("aria-selected")).toBe("true");
  });
});

describe("any size of mailbox", () => {
  const sizes: readonly (readonly [string, number])[] = [
    ["15", 15],
    ["1,000", 1000],
    ["10,000", 10_000],
    ["100,000", 100_000],
  ];

  // Guards: a count that does not fit, loses its grouping or breaks a chart at a size the design promises.
  it.each(sizes)("draws the dashboard and the plan for %s emails", async (formatted, total) => {
    const overview: Overview = {
      ...sorted,
      scanned: total,
      cleanable: [{ category: "promotion", count: Math.floor(total / 4), size: total * 1000 }],
      figures: { ...empty.figures, totalSize: total * 10_000 },
    };
    setup(
      { overviews: { all: overview }, mailboxes: { all: mailboxOf({ promotion: total }) } },
      "/overview?tab=mailbox",
    );
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    expect(screen.getAllByText(formatted).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(5);
  });

  // Guards: a new account with one month of mail drawing a broken or empty chart.
  it("draws a single month of mail", async () => {
    const monthly = MONTHS.map((_, index) => (index === MONTHS.length - 1 ? 15 : 0));
    const mailbox: Mailbox = {
      ...mailboxOf({ promotion: 15 }),
      types: mailboxOf({ promotion: 15 }).types.map((row) =>
        row.type === "promotion" ? { ...row, monthly } : row,
      ),
    };
    setup(
      { overviews: { all: { ...sorted, scanned: 15 } }, mailboxes: { all: mailbox } },
      "/overview?tab=mailbox",
    );
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    expect(
      screen.getByText("Your mailbox is new here. The line appears as more email arrives."),
    ).toBeTruthy();
    expect(screen.queryByText(/emails a month/)).toBeNull();
    expect(
      screen.queryByRole("table", { name: "Emails in your mailbox, month by month" }),
    ).toBeNull();
  });

  // Guards: two years with no arrivals failing instead of drawing a flat line.
  it("draws a mailbox with 24 months of zeros", async () => {
    const mailbox: Mailbox = {
      ...mailboxOf({}),
      types: mailboxOf({}).types.map((row) =>
        row.type === "newsletter" ? { ...row, emails: 500, monthly: zeros() } : row,
      ),
    };
    setup({ overviews: { all: sorted }, mailboxes: { all: mailbox } }, "/overview?tab=mailbox");
    expect(await screen.findByRole("heading", { name: "Growth" })).toBeTruthy();
    expect(screen.getByText("No new email in the last two years.")).toBeTruthy();
    expect(screen.queryByText(/emails a month/)).toBeNull();
    expect(screen.getAllByText("500").length).toBeGreaterThan(0);
  });

  // Guards: an empty mailbox showing zeros as figures, or a chart with nothing to draw failing.
  it("draws a dashboard with no mail yet", async () => {
    setup(
      { overviews: { all: { ...empty, scanned: 1 } }, mailboxes: { all: mailboxOf({}) } },
      "/overview?tab=mailbox",
    );
    expect(await screen.findByRole("heading", { name: "By type" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Space" })).toBeNull();
  });
});

describe("languages", () => {
  // Guards: English-only copy or sizes on the new screen.
  it("speaks French", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } }, "/overview", "fr");
    expect(await screen.findAllByText("7 personnes vous attendent")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Le plan de Pochi" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Votre boîte mail" })).toBeTruthy();
  });

  it("speaks Japanese", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } }, "/overview", "ja");
    expect(await screen.findAllByText("7人があなたの返信を待っています")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "メールボックス" })).toBeTruthy();
  });
});
