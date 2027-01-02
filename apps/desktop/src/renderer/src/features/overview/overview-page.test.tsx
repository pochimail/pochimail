// @vitest-environment jsdom

import { monthsEnding } from "@pochimail/cleanup/policies/mailbox-months";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { clearScanFailure } from "#renderer/lib/scan-failure.ts";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";

import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  cleanup();
  clearScanFailure();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

type Overview = OutputOf<"overview.get">;
type Mailbox = OutputOf<"overview.mailbox">;
const NOW = new Date("2026-12-04T12:00:00Z");
const MONTHS = monthsEnding(NOW, 24);

const empty: Overview = {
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
const sorted: Overview = {
  scanned: 1000,
  toReview: 10,
  waiting: 7,
  deadlines: 1,
  important: 2,
  oldestWaitingDays: 9,
  figures: { ...empty.figures, totalSize: 900_000_000, mailboxSize: 640_000_000 },
};
const quiet: Overview = {
  ...empty,
  scanned: 40,
  figures: { ...empty.figures, totalSize: 9_000_000, mailboxSize: 9_000_000 },
};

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

type Counts = OutputOf<"mailbox.types">;
type Week = OutputOf<"overview.week">;
const countsOf = (mailbox: Mailbox): Counts =>
  Object.fromEntries(mailbox.types.map((row) => [row.type, row.emails - row.handled])) as Counts;

type Sections = Record<
  string,
  readonly [emails: number, senders: number, unsubscribable: number, bytes?: number]
>;
const SORTED_SECTIONS: Sections = {
  newsletter: [300, 12, 12, 52_000_000],
  notification: [120, 4, 0, 3_000_000],
};

type SenderRow = OutputOf<"review.senders">["items"][number];
const HOUR = 3_600_000;
const senderOf = (accountId: string, domain: string, hoursAgo: number, emails = 1): SenderRow => {
  const at = new Date(Date.now() - hoursAgo * HOUR).toISOString();
  return {
    accountId,
    senderKey: `d:${domain}`,
    domain,
    senders: 1,
    messageId: `m-${domain}`,
    emails,
    firstAt: at,
    lastAt: at,
    sizeBytes: null,
    protectedMail: true,
    hasProtected: false,
    suspicious: false,
    kept: false,
    canUnsubscribe: false,
    opened: 0,
    confidence: "protected",
    actionableEmails: 0,
    actionableBytes: null,
    archivableEmails: 0,
    archivableBytes: null,
  };
};

type Fixtures = {
  jobs?: OutputOf<"scan.status">;
  overviews: Record<string, Overview>;
  senders?: Record<string, readonly SenderRow[]>;
  mailboxes?: Record<string, Mailbox>;
  connections?: Record<"accounts" | "subscriptions" | "orders", number>;
  counts?: Record<string, Counts>;
  unclassified?: number;
  week?: Week;
  failMailbox?: boolean;
  sections?: Sections | "loading" | "failing";
  documents?: "loading" | "failing";
  question?: NonNullable<OutputOf<"overview.ask">>;
  offline?: boolean;
  followed?: OutputOf<"cleanup.followedSenders">["senders"];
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
    sendersAsked: [] as string[],
    emails: [] as InputOf<"accounts.openEmail">[],
    listed: [] as InputOf<"mail.fromSender">[],
    mailboxAsked: 0,
    counts: structuredClone(initial.counts ?? {}),
    unclassified: initial.unclassified ?? 0,
    week: initial.week ?? {
      received: 214,
      archived: 30,
      autoArchived: 0,
      trashed: 12,
      unsubscribed: 3,
    },
    weekAsked: 0,
    question: initial.question ?? null,
    pressed: [] as string[],
    kept: [] as string[],
    followed: initial.followed ?? [],
    stoppedSenders: [] as string[],
    undone: [] as string[],
    history: true,
    failActivity: false,
    jobs: initial.jobs ?? [],
    listeners: [] as ((event: EventOf<"app.events">) => void)[],
    started: [] as string[],
    failOverview: false,
    failMailbox: initial.failMailbox ?? false,
    sections: initial.sections,
    noAccounts,
    needsReauth: [] as { accountId: string; provider: string; reason: "auth-expired" }[],
    reconnected: [] as string[],
    resumed: [] as string[],
    stopped: 0,
    emitters: new Map<string, ((e: EventOf<"scan.progress">) => void)[]>(),
    progress: async (event: EventOf<"scan.progress">) => {
      await waitFor(() => expect(state.emitters.has(event.accountId)).toBe(true));
      for (const emit of state.emitters.get(event.accountId) ?? []) emit(event);
    },
  };
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "digest.get": () => ({
        ready: true,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        generatedAt: NOW.toISOString(),
      }),
      "review.section": async ({ type }) => {
        if (state.sections === "loading") await new Promise(() => undefined);
        if (state.sections === "failing") throw new Error("down");
        const fallback: Sections =
          state.overviews.all?.scanned === sorted.scanned ? SORTED_SECTIONS : {};
        const found = typeof state.sections === "object" ? state.sections : fallback;
        const [emails, senders, unsubscribable, bytes] = found[type] ?? [0, 0, 0];
        const none = {
          senders: 0,
          emails: 0,
          sizeBytes: null,
          unsubscribable: 0,
          archivableSenders: 0,
          archivableEmails: 0,
          archivableBytes: null,
        };
        return {
          sure: {
            senders,
            emails,
            sizeBytes: bytes ?? null,
            unsubscribable,
            archivableSenders: senders,
            archivableEmails: emails,
            archivableBytes: bytes ?? null,
          },
          call: none,
          kept: none,
          protected: none,
        };
      },
      "documents.kinds": async () => {
        if (initial.documents === "loading") await new Promise(() => undefined);
        if (initial.documents === "failing") throw new Error("down");
        return {
          kinds: [],
          fallback: null,
          folders: { default: null, kinds: {} },
          unread: 0,
          unreachable: null,
        };
      },
      "review.senders": ({ accountIds, type, review, sort, cursor }) => {
        state.sendersAsked.push(`${accountIds.join(",")}:${type}:${review}:${sort}`);
        const all = initial.senders?.[`${accountIds[0]}:${type}:${review}`] ?? [];
        const offset = Number(cursor?.split("|")[1] ?? 0);
        const end = offset + 50;
        return {
          total: all.reduce((sum, row) => sum + row.emails, 0),
          items: all.slice(offset, end),
          nextCursor: end < all.length ? `0|${end}` : null,
          asOf: new Date().toISOString(),
        };
      },
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: true,
        needsReauth: state.needsReauth,
      }),
      "accounts.reconnect": ({ accountId }) => {
        state.reconnected.push(accountId);
        return { status: "cancelled" as const };
      },
      "sync.now": () => ({ results: [] }),
      "scan.start": ({ accountId }) => {
        state.started.push(accountId);
        return { jobId: `job-${accountId}` };
      },
      "scan.resume": ({ jobId }) => {
        state.resumed.push(jobId);
        return undefined;
      },
      "accounts.list": () =>
        state.noAccounts
          ? []
          : [
              { id: "a1", provider: "gmail" as const, displayName: "ann@example.test" },
              { id: "a2", provider: "graph" as const, displayName: "ann@work.example.test" },
            ],
      "mailbox.types": ({ accountIds }) => {
        const scope = accountIds.length === 1 ? (accountIds[0] ?? "all") : "all";
        return (
          state.counts[scope] ??
          countsOf(
            state.mailboxes[scope] ??
              mailboxOf({ notification: (state.overviews[scope] ?? empty).scanned }),
          )
        );
      },
      "mailbox.unclassified": () => state.unclassified,
      "connections.list": () => ({
        counts: initial.connections ?? { accounts: 0, subscriptions: 0, orders: 0 },
        closed: 0,
        more: false,
        marked: { change: 0, close: 0 },
        connections: [],
        next: null,
      }),
      "mailbox.topics": () => [],
      "overview.ask": () => state.question,
      "accounts.openableEmail": () => ["a1", "a2"],
      "accounts.openEmail": (input) => {
        state.emails.push(input);
        return { opened: true };
      },
      "mail.fromSender": (input) => {
        state.listed.push(input);
        return { emails: [], nextCursor: null };
      },
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.map((messageId) => ({ messageId, name: "bob@gmail.com" })),
      }),
      "cleanup.acceptSender": ({ senderHash }) => {
        if (initial.offline) return { status: "offline" as const, emails: 0 };
        state.pressed.push(senderHash);
        state.question = null;
        return { status: "unsubscribed" as const, emails: 25, batchId: "batch_1" };
      },
      "cleanup.keep": ({ messageIds }) => {
        state.kept.push(...messageIds);
        state.question = null;
        return { kept: 1 };
      },
      "cleanup.followedSenders": () => ({ senders: state.followed }),
      "cleanup.stopSender": ({ senderHash }) => {
        state.stoppedSenders.push(senderHash);
        state.followed = [];
        return { stopped: true };
      },
      "cleanup.undo": (input) => {
        state.undone.push("batchId" in input ? input.batchId : input.actionId);
        const none = { undone: 1, alreadyUndone: 0, irreversible: 0, notApplied: 0, failed: 0 };
        return { ...none, emailsUndone: 25, emailsRemaining: 0 };
      },
      "overview.week": () => {
        state.weekAsked++;
        return state.week;
      },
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
        notifications: true,
        ...(locale !== undefined ? { locale } : {}),
      }),
    },
    subscriptions: {
      "app.events": (_input, emit) => {
        state.listeners.push(emit);
        return undefined;
      },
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

const WAITING = "7 people are waiting on you";

const main = () => within(screen.getByRole("main"));
const voice = () => within(document.querySelector('[data-slot="masthead"]') as HTMLElement);
const plan = () =>
  within(screen.getByRole("heading", { name: "Pochi’s plan" }).closest("section") as HTMLElement);
const planReady = async () => {
  await screen.findByRole("heading", { name: "Pochi’s plan" });
  return plan();
};
const ledger = () =>
  within(screen.getByRole("heading", { name: "Your mailbox" }).closest("section") as HTMLElement);
const ledgerReady = async () => {
  await screen.findByRole("heading", { name: "Your mailbox" });
  return ledger();
};
const ledgerCounts = () =>
  ledger()
    .getAllByRole("listitem")
    .map((row) =>
      Number(row.querySelector('[data-slot="ledger-count"]')?.textContent?.replaceAll(",", "")),
    );

const rowButton = (sentence: string | RegExp) => {
  const row = screen
    .getAllByText(sentence)
    .map((node) => node.closest("li"))
    .find((item) => item !== null);
  if (row === null || row === undefined) throw new Error(`No row for ${sentence}`);
  return within(row).getByRole("button");
};

describe("one screen", () => {
  // Guards: the Today / Your mailbox tabs coming back, or the plan and the ledger not on the same screen.
  it("shows Pochi's sentence and one action, the plan and Your mailbox together, with no tabs", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Your mailbox" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pochi’s plan" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(voice().getAllByRole("button")).toHaveLength(1);
  });

  // Guards: the headline repeating the first plan row ("22 people are waiting on you" twice).
  it("leads with the row that needs you, its reason and its action, and leaves that row out of the plan", async () => {
    setup({ overviews: { all: sorted } });
    expect(await screen.findByText(WAITING)).toBeTruthy();
    expect(screen.getAllByText(WAITING)).toHaveLength(1);
    expect(voice().getByText(WAITING)).toBeTruthy();
    expect(voice().getByText("The oldest has waited 9 days")).toBeTruthy();
    expect(voice().getByRole("button", { name: "See who" })).toBeTruthy();
    const rows = (await planReady()).getAllByRole("listitem").map((row) => row.textContent ?? "");
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("1 sender has a recent unopened notice");
    expect(rows[1]).toContain("2 senders are people you have replied to");
    expect(rows[2]).toContain("Unsubscribe from 12 newsletters you never open");
    expect(rows[3]).toContain("Archive 120 alert emails");
  });

  // Guards: a cleanup step that does not say how many senders to review, or an icon that ignores the move's own act.
  it("names the senders and the move's act on cleanup steps", async () => {
    setup({
      overviews: { all: sorted },
      sections: { newsletter: [300, 12, 0], notification: [120, 1, 0] },
    });
    const newsletters = await screen.findByRole("button", { name: "Review 12 senders" });
    const row = newsletters.closest("li") as HTMLElement;
    expect(row.textContent).toContain("Archive 300 newsletter emails you never open");
    expect(row.querySelector('[data-icon="archive"]')).not.toBeNull();
    expect(rowButton("1 sender has a recent unopened notice").textContent).toBe("See notices");
    expect(rowButton("Archive 120 alert emails").textContent).toBe("Review 1 sender");
  });

  // Guards: "nothing to clear", or a plan without its moves, while the moves are still being read.
  it("keeps the loading state until the moves are read", async () => {
    setup({ overviews: { all: sorted }, sections: "loading" });
    expect(await screen.findByRole("status", { name: "Loading your overview" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull());
    expect(screen.queryByText(/Nothing (needs you|else|to clear)/)).toBeNull();
  });

  // Guards: a documents figure shown blank, or as zero, while the count is unread or unreadable.
  it.each(["loading", "failing"] as const)(
    "shows no documents figure while the count is %s",
    async (documents) => {
      setup({ overviews: { all: sorted }, documents });
      const glance = await screen.findByRole("list", { name: "At a glance" });
      expect(within(glance).queryByRole("link", { name: /documents/ })).toBeNull();
      await waitFor(() =>
        expect(glance.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
          documents === "loading" ? 1 : 0,
        ),
      );
    },
  );

  // Guards: moves that failed to load shown as an empty plan, with no way to read them again.
  it("offers a retry when the moves cannot be read", async () => {
    const user = userEvent.setup();
    const state = setup({ overviews: { all: sorted }, sections: "failing" });
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull();
    state.sections = SORTED_SECTIONS;
    await user.click(retry);
    expect(await screen.findByRole("heading", { name: "Pochi’s plan" })).toBeTruthy();
  });

  // Guards: the old "What I've done" ledger staying on Overview, now that Activity owns history.
  it("no longer shows what Pochi has done", async () => {
    setup({ overviews: { all: sorted } });
    await screen.findByText(WAITING);
    expect(screen.queryByText("What I’ve done")).toBeNull();
    expect(screen.queryByText("emails archived")).toBeNull();
  });

  // Guards: a first view with no single place to begin, or a Start here card repeating a row.
  it("before Pochi has acted, points to the first clean-up from the headline, and the plan holds the rest", async () => {
    const state = setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    state.history = false;
    expect(await screen.findByText("420 emails to clear")).toBeTruthy();
    expect(voice().getByRole("button", { name: "Review newsletters" })).toBeTruthy();
    expect(voice().getByText("Unsubscribe from 12 newsletters you never open, 52 MB")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Start here" })).toBeNull();
    const rows = (await planReady()).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.textContent).join()).not.toContain("newsletters");
  });

  // Guards: a first read that ends without Pochi's hop, or a hop under the OS reduced-motion preference.
  it("hops Pochi once when the first read ends, and only swaps the pose under reduced motion", async () => {
    const pochi = () =>
      document.querySelector('[data-slot="masthead"] [data-slot="pochi-presence"]');
    const state = setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    state.history = false;
    await screen.findByText("420 emails to clear");
    expect(pochi()?.getAttribute("data-state")).toBe("celebrate");
    expect(pochi()?.querySelector(".animate-presence-hop")).not.toBeNull();
    cleanup();

    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } }).history = false;
    await screen.findByText("420 emails to clear");
    expect(pochi()?.getAttribute("data-state")).toBe("celebrate");
    expect(pochi()?.querySelector(".animate-presence-hop")).toBeNull();
  });

  // Guards: "Nothing needs you today" or a lead while mail has no type.
  it("says it is still sorting, with no action, and keeps the whole plan", async () => {
    setup({ overviews: { all: quiet }, unclassified: 15 });
    expect(await screen.findByText("I’m still sorting 15 emails.")).toBeTruthy();
    expect(screen.queryByText("Nothing needs you today.")).toBeNull();
    cleanup();

    const state = setup({ overviews: { all: sorted }, unclassified: 360 });
    state.history = false;
    expect(await screen.findByText("I’m still sorting 360 emails.")).toBeTruthy();
    expect(screen.queryByText(/emails to clear/)).toBeNull();
    expect(voice().queryByRole("button")).toBeNull();
    expect((await planReady()).getAllByRole("listitem")).toHaveLength(5);
  });

  // Guards: the first read showing zeros beside a blank plan column, with nothing about what is coming.
  it("shows what reading gives while nothing has been found yet", async () => {
    const state = setup({
      overviews: { all: { ...empty, scanned: 5 } },
      counts: { all: countsOf(mailboxOf({ notification: 0 })) },
    });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 5 }];
    expect(await screen.findByRole("heading", { level: 2, name: "Documents" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Your mailbox" })).toBeNull();
  });

  // Guards: a stale "still sorting" number while the scan has moved on.
  it("moves the sorting count as the scan goes", async () => {
    const state = setup({ overviews: { all: sorted }, unclassified: 360 });
    expect(await screen.findByText("I’m still sorting 360 emails.")).toBeTruthy();
    state.unclassified = 40;
    await state.progress({ accountId: "a1", phase: "classifying", processed: 960, total: 1000 });
    await waitFor(() => expect(screen.getByText("I’m still sorting 40 emails.")).toBeTruthy(), {
      timeout: 4000,
    });
    expect(screen.queryByText(/360/)).toBeNull();
  });

  // Guards: an Overview headline that keeps a sorting count while plans are already shown.
  it("counts what the scan has read and the plans found so far, then says today's line", async () => {
    const state = setup({ overviews: { all: sorted }, unclassified: 800 });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 11_400 }];
    const reading = "Sorting your emails: 11,400 read so far. Found 5 plans so far.";
    expect((await screen.findAllByText(reading)).length).toBeGreaterThan(0);
    expect((await planReady()).getAllByRole("listitem")).toHaveLength(5);
    expect(voice().queryByRole("button")).toBeNull();
    expect(screen.queryByText(/still sorting/)).toBeNull();

    await state.progress({ accountId: "a1", phase: "fetching", processed: 1_234_567, total: null });
    const more = "Sorting your emails: 1,234,567 read so far. Found 5 plans so far.";
    expect((await screen.findAllByText(more)).length).toBeGreaterThan(0);

    state.jobs = [];
    state.unclassified = 0;
    await state.progress({ accountId: "a1", phase: "done", processed: 1_234_567, total: null });
    expect(await voice().findByText(WAITING, {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByText(/Sorting your emails/)).toBeNull();
  });

  // Guards: a second account's read replacing the first account's plan, or read without naming it.
  it("names the account being read next to one that is ready, and keeps the plan", async () => {
    const state = setup({ overviews: { all: sorted }, unclassified: 800 });
    state.jobs = [{ accountId: "a2", jobId: "j2", status: "running", processed: 3120 }];
    expect(
      (await screen.findAllByText("Reading ann@work.example.test: 3,120 so far.")).length,
    ).toBeGreaterThan(0);
    expect((await planReady()).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(screen.queryByText(/still sorting/)).toBeNull();
    const accounts = within(screen.getByRole("region", { name: "Accounts" }));
    expect(accounts.getByText("3,120 emails read")).toBeTruthy();
    expect(accounts.getByText(/^[\d,]+ emails$/)).toBeTruthy();

    await state.progress({ accountId: "a2", phase: "fetching", processed: 4000, total: 12_904 });
    expect(
      (await screen.findAllByText("Reading ann@work.example.test: 4,000 of 12,904.")).length,
    ).toBeGreaterThan(0);
  });

  // Guards: the account being read named on a screen scoped to one account.
  it("keeps one selected account to its own view while another account is read", async () => {
    const state = setup({ overviews: { all: sorted, a1: sorted } }, "/overview?account=a1");
    state.jobs = [{ accountId: "a2", jobId: "j2", status: "running", processed: 3120 }];
    expect((await screen.findAllByText(WAITING)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Reading ann@work/)).toBeNull();
    expect(screen.queryByRole("region", { name: "Accounts" })).toBeNull();
  });

  // Guards: a failed read of the log claiming "nothing has changed yet".
  it("falls back to the returning view, not the first-time line, when the log cannot be read", async () => {
    const state = setup({ overviews: { all: sorted } });
    state.failActivity = true;
    expect(await screen.findByText(WAITING, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText(/emails to clear/)).toBeNull();
  });

  // Guards: an empty plan on a quiet day, an awake Pochi, or This week missing.
  it("on a quiet day, Pochi sleeps and This week replaces the plan", async () => {
    setup({
      overviews: { all: quiet },
      mailboxes: { all: mailboxOf({ notification: 30, promotion: 10 }) },
    });
    expect(await screen.findByText("Nothing needs you today.")).toBeTruthy();
    expect(
      document
        .querySelector('[data-slot="masthead"] [data-slot="pochi-presence"]')
        ?.getAttribute("data-state"),
    ).toBe("sleepy");
    const week = within(
      (await screen.findByRole("heading", { name: "This week" })).closest("section") as HTMLElement,
    );
    expect(week.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Emails in214",
      "Archived30",
      "Moved to Trash12",
      "Unsubscribed3",
    ]);
    expect(week.getByRole("link", { name: "See it in Activity" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull();
    expect(voice().queryByRole("button")).toBeNull();
  });

  // Guards: This week read on every Overview, though only a quiet day shows it.
  it("reads This week only when it is shown", async () => {
    const state = setup({ overviews: { all: sorted } });
    await screen.findByText(WAITING);
    expect(state.weekAsked).toBe(0);
  });

  // Guards: This week under Pochi's lead when her one row was the whole plan, which is not a quiet day.
  it("shows neither a plan nor This week when the lead was the only row", async () => {
    const state = setup({
      overviews: { all: { ...quiet, waiting: 2, toReview: 2, oldestWaitingDays: 1 } },
    });
    expect(await screen.findByText("2 people are waiting on you")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Your mailbox" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "This week" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Pochi’s plan" })).toBeNull();
    expect(state.weekAsked).toBe(0);
  });

  // Guards: "Nothing needs you" while a scan is still running and has found no rows yet.
  it("says it is still reading while a scan runs with nothing found", async () => {
    const state = setup({ overviews: { all: quiet } });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 10 }];
    expect(await screen.findByText("Reading your email")).toBeTruthy();
    expect(screen.queryByText("Nothing needs you today.")).toBeNull();
  });

  // Guards: a row that opens another row's sheet or section, or a cleanup link that carries an email in its target.
  it("opens the sheet of each row that needs you and the section of each clean-up", async () => {
    const user = userEvent.setup();
    const { router } = setup({ overviews: { all: sorted } });
    await screen.findByText(WAITING);
    const sheets: readonly (readonly [() => HTMLElement, string])[] = [
      [() => voice().getByRole("button", { name: "See who" }), "Waiting on you"],
      [() => rowButton("1 sender has a recent unopened notice"), "Unopened notices"],
      [() => rowButton("2 senders are people you have replied to"), "Important people"],
    ];
    for (const [button, title] of sheets) {
      await user.click(button());
      const sheet = await screen.findByRole("dialog", { name: title });
      await user.click(within(sheet).getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(router.state.location.pathname).toBe("/overview");
    }
    for (const [sentence, path] of [
      ["Archive 120 alert emails", "/overview?move=notification"],
      ["Unsubscribe from 12 newsletters you never open", "/overview?move=newsletter"],
    ] as const) {
      await user.click(rowButton(sentence));
      await waitFor(() => expect(router.state.location.href).toBe(path));
      expect(JSON.stringify(router.state.location.search)).not.toMatch(/@|message|email|review/iu);
      await router.navigate({ to: "/overview" });
      await screen.findByText(WAITING);
    }
  });

  it("asks for the selected account only and says whose numbers they are (guards an Overview that ignores the account switcher)", async () => {
    const state = setup(
      {
        overviews: {
          all: sorted,
          a2: { ...empty, scanned: 5, toReview: 2, waiting: 2, oldestWaitingDays: 1 },
        },
      },
      "/overview?account=a2",
    );
    await screen.findByText("2 people are waiting on you");
    expect(state.asked).toEqual(["a2"]);
  });

  it("changes figures in place when a progress event arrives, without going back to a loading state (guards flicker and stale numbers)", async () => {
    const state = setup({ overviews: { all: sorted } });
    state.jobs = [
      { accountId: "a1", jobId: "j1", status: "running", processed: 500 },
      { accountId: "a2", jobId: "j2", status: "running", processed: 0 },
    ];
    await screen.findByText(WAITING);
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
    await screen.findByText(WAITING);
    const before = state.asked.length;
    for (let i = 1; i <= 20; i++)
      await state.progress({ accountId: "a1", phase: "classifying", processed: i, total: 100 });
    await new Promise((r) => setTimeout(r, 1300));
    expect(state.asked.length - before).toBeLessThanOrEqual(2);
    expect(state.asked.length - before).toBeGreaterThanOrEqual(1);
  });

  it("stops listening when the screen is left (guards leaked subscriptions after navigating away)", async () => {
    const state = setup({ overviews: { all: sorted } });
    await screen.findByText(WAITING);
    await waitFor(() => expect(state.emitters.get("a1")?.length).toBeGreaterThan(0));
    cleanup();
    await waitFor(() => expect(state.stopped).toBeGreaterThan(0));
  });
});

describe("states without a plan", () => {
  it("shows no size for mail that was read without one (guards a 0 MB figure on an Outlook account)", async () => {
    setup({ overviews: { all: { ...empty, scanned: 5 } } });
    expect(await screen.findByText(/sorted/)).toBeTruthy();
    expect(screen.queryByText(/\b0 MB\b/)).toBeNull();
  });

  it("offers a retry when the figures cannot be loaded and recovers (guards skeletons forever after a failed first load)", async () => {
    const user = userEvent.setup();
    const state = setup({ overviews: { all: sorted } });
    state.failOverview = true;
    expect(
      await screen.findByText("I couldn’t read your overview.", {}, { timeout: 5000 }),
    ).toBeTruthy();
    state.failOverview = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(WAITING)).toBeTruthy();
  });

  it("asks to connect only when no account exists (guards the connect prompt on a connected account)", async () => {
    const state = setup({ overviews: { all: empty } }, "/overview", undefined, true);
    expect(await screen.findByText("No account connected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect an account" })).toBeTruthy();
    expect(state.noAccounts).toBe(true);
  });

  it("says it is syncing, with no button of its own, for a connected account with no mail (guards 'Connect an account' after a connect, and a second Scan button)", async () => {
    setup({
      overviews: { all: empty },
      jobs: [{ accountId: "a1", jobId: "job-a1", status: "running", processed: 0 }],
    });
    expect(await screen.findByRole("heading", { name: "Syncing your first emails" })).toBeTruthy();
    expect(main().queryByRole("button")).toBeNull();
  });
});

describe("a check that failed", () => {
  const failAll = async (state: ReturnType<typeof setup>) => {
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    for (const send of state.listeners)
      send({ type: "ScanFailed", accountId: "a1", reason: "unknown" });
  };

  // Guards: "Syncing your first emails" left up after the first read failed, with no way to try again.
  it("replaces the first-read state with why it stopped, and Try again reads again", async () => {
    const state = setup({ overviews: { all: empty } });
    await failAll(state);
    expect(await voice().findByText("I couldn’t check your mail.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Syncing your first emails" })).toBeNull();
    await userEvent.setup().click(voice().getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(state.started).toEqual(["a1", "a2"]));
  });

  // Guards: "Nothing needs you today" above a mailbox that can no longer be checked.
  it("says so in the masthead over the figures already read", async () => {
    const state = setup({ overviews: { all: quiet } });
    await screen.findByRole("heading", { name: "Your mailbox" });
    await failAll(state);
    // Only one of two accounts failed: the day's sentence stays, with a quiet line.
    expect(await voice().findByText(/^I couldn’t check your mail\./)).toBeTruthy();
    expect(voice().getByText("Nothing needs you today.")).toBeTruthy();
    expect(voice().getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("Connections", () => {
  const block = () => screen.findByRole("region", { name: "Connections" });

  // Guards: the block showing another figure than the Connections tabs, or a row that opens the wrong tab.
  it("counts each kind and opens its tab", async () => {
    const user = userEvent.setup();
    const connections = { accounts: 1200, subscriptions: 3, orders: 8 };
    const { router } = setup({ overviews: { all: sorted }, connections });
    const region = within(await block());
    await region.findByRole("link", { name: "Accounts" });
    expect(region.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Accounts1,200",
      "Subscriptions3",
      "Orders8",
    ]);

    await user.click(region.getByRole("link", { name: "Orders" }));

    await waitFor(() => expect(router.state.location.href).toBe("/connections?tab=orders"));
  });

  // Guards: three zeros shown for a mailbox with nothing found.
  it("says nothing was found instead of listing zeros", async () => {
    setup({ overviews: { all: sorted } });
    const region = within(await block());
    expect(await region.findByRole("heading", { name: "No connections yet" })).toBeTruthy();
    expect(region.queryByRole("link")).toBeNull();
  });
});

describe("Your mailbox", () => {
  // Guards: a type counted from another figure than the type counts (2,431 vs 2,276).
  it("counts each type from the type counts", async () => {
    setup({ overviews: { all: { ...sorted, scanned: 1500 } }, mailboxes: { all: sortedMailbox } });
    await (await ledgerReady()).findByText("Newsletters");
    for (const [name, count] of [
      ["Alert emails", "400"],
      ["Newsletters", "300"],
      ["Promotions", "100"],
    ] as const) {
      expect(ledger().getByRole("link", { name }).closest("li")?.textContent).toContain(count);
    }
    expect(ledgerCounts().reduce((a, b) => a + b, 0)).toBe(900);
    expect(screen.queryByText("1,500")).toBeNull();
  });

  // Guards: archived or trashed mail shown as space that stays (900 MB stored, 640 MB still in the mailbox), or the total missing.
  it("sizes only the mail still in the mailbox, and shows how much of it can go", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    await (await ledgerReady()).findByText("Newsletters");
    const key = (text: string) => (_: string, element: Element | null) =>
      element?.tagName === "LI" && element.textContent === text;
    expect(ledger().getByText(key("585 MBStays"))).toBeTruthy();
    expect(ledger().getByText(key("55 MBCan goof 640 MB"))).toBeTruthy();
  });

  // Guards: a cleanup row that cannot open its section, or Personal and Transactional still offering a list (ADR 0021).
  it("opens a cleanup type's section from its row, and counts Personal and Transactional with no link", async () => {
    const user = userEvent.setup();
    const { router } = setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    const rows = await ledgerReady();
    await rows.findByRole("link", { name: "Newsletters" });
    expect(rows.getByText("Personal").closest("li")?.textContent).toContain("100");
    expect(rows.getByText("Transactional").closest("li")?.textContent).toContain("0");
    expect(rows.queryByRole("link", { name: /Personal|Transactional/ })).toBeNull();
    const nav = within(screen.getByRole("navigation", { name: "Main navigation" }));
    expect(nav.queryByRole("link", { name: /Personal|Transactional/ })).toBeNull();
    expect(nav.queryByText("Catch up")).toBeNull();
    await user.click(rows.getByRole("link", { name: "Newsletters" }));
    await waitFor(() => expect(router.state.location.href).toBe("/overview?move=newsletter"));
  });

  // Guards: a trend's numbers reaching assistive technology only as a picture.
  it("gives each trend its numbers as a table", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } });
    expect(
      await screen.findByRole("table", { name: "Newsletters: emails per month" }),
    ).toBeTruthy();
  });

  it("offers a retry when the ledger cannot be read and recovers (guards skeletons forever)", async () => {
    const user = userEvent.setup();
    const state = setup({
      overviews: { all: sorted },
      mailboxes: { all: sortedMailbox },
      failMailbox: true,
    });
    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 5000 });
    expect(voice().getByText(WAITING)).toBeTruthy();
    state.failMailbox = false;
    await user.click(retry);
    expect(await screen.findByRole("heading", { name: "Your mailbox" })).toBeTruthy();
  });
});

describe("any size of mailbox", () => {
  const sizes: readonly (readonly [string, number])[] = [
    ["15", 15],
    ["1,000", 1000],
    ["10,000", 10_000],
    ["100,000", 100_000],
  ];

  // Guards: a count that does not fit or loses its grouping at a size the design promises.
  it.each(sizes)("draws the plan and the ledger for %s emails", async (formatted, total) => {
    const overview: Overview = {
      ...sorted,
      scanned: total,
      figures: { ...empty.figures, totalSize: total * 10_000, mailboxSize: total * 10_000 },
    };
    setup({ overviews: { all: overview }, mailboxes: { all: mailboxOf({ promotion: total }) } });
    expect(await screen.findByRole("heading", { name: "Pochi’s plan" })).toBeTruthy();
    expect((await ledgerReady()).getAllByText(formatted).length).toBeGreaterThan(0);
    expect(ledgerCounts()).toHaveLength(5);
  });

  // Guards: a new account with one month of mail drawing a broken trend.
  it("draws a single month of mail without a trend", async () => {
    const monthly = MONTHS.map((_, index) => (index === MONTHS.length - 1 ? 15 : 0));
    const mailbox: Mailbox = {
      ...mailboxOf({ promotion: 15 }),
      types: mailboxOf({ promotion: 15 }).types.map((row) =>
        row.type === "promotion" ? { ...row, monthly } : row,
      ),
    };
    setup({ overviews: { all: { ...sorted, scanned: 15 } }, mailboxes: { all: mailbox } });
    expect(await (await ledgerReady()).findByText("Promotions")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Promotions: emails per month" })).toBeNull();
  });

  // Guards: an empty mailbox showing a space bar with nothing in it.
  it("draws a ledger with no mail yet", async () => {
    setup({ overviews: { all: { ...empty, scanned: 1 } }, mailboxes: { all: mailboxOf({}) } });
    expect(await screen.findByRole("heading", { name: "Your mailbox" })).toBeTruthy();
    expect(ledgerCounts()).toEqual([0, 0, 0, 0, 0]);
    expect(screen.queryByText(/^Stays/)).toBeNull();
  });
});

describe("languages", () => {
  // Guards: English-only copy on the new screen.
  it("speaks French", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } }, "/overview", "fr");
    expect(await screen.findAllByText("7 personnes attendent votre réponse")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Le plan de Pochi" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Votre boîte de messagerie" })).toBeTruthy();
  });

  it("speaks Japanese", async () => {
    setup({ overviews: { all: sorted }, mailboxes: { all: sortedMailbox } }, "/overview", "ja");
    expect(await screen.findAllByText("7人が返信を待っています")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "メールボックス" })).toBeTruthy();
  });
});

describe("Waiting on you", () => {
  const openSheet = async () => {
    const user = userEvent.setup();
    await screen.findByText(WAITING);
    await user.click(voice().getByRole("button", { name: "See who" }));
    return { user, sheet: within(await screen.findByRole("dialog", { name: "Waiting on you" })) };
  };

  // Guards: the people waiting longest buried under newer ones, a sender counted in two types listed twice, one account left out, or an email or company list asked of the wrong account.
  it("lists who waits across accounts and types, oldest first, and opens a sender's email or company list", async () => {
    const state = setup({
      overviews: { all: sorted },
      senders: {
        "a1:personal:waiting": [
          senderOf("a1", "newer.example", 50),
          senderOf("a1", "today.example", 3),
        ],
        "a1:transactional:waiting": [senderOf("a1", "newer.example", 49)],
        "a2:personal:waiting": [senderOf("a2", "older.example", 9 * 24, 2)],
      },
    });
    const { user, sheet } = await openSheet();
    await sheet.findByText("older.example");
    expect(sheet.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "More than a week",
      "This week",
      "Today",
    ]);
    const rows = sheet.getAllByRole("listitem").map((row) => row.textContent ?? "");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatch(/older\.exampleann@work\.example\.test9 days/u);
    expect(rows[1]).toMatch(/newer\.exampleann@example\.test2 days/u);
    expect(rows[2]).toMatch(/today\.example.*3 h/u);
    await user.click(sheet.getByRole("button", { name: "Details: older.example" }));
    const older = within(screen.getByRole("dialog", { name: "older.example" }));
    expect(older.getAllByRole("listitem").map((fact) => fact.textContent)).toEqual([
      "Waited9 days",
      "Emails2",
      "Accountann@work.example.test",
    ]);
    await user.click(await older.findByRole("button", { name: "Open email" }));
    await waitFor(() => expect(state.emails).toMatchObject([{ accountId: "a2" }]));
    await user.click(older.getByRole("button", { name: "All emails" }));
    expect(await older.findByText("No emails from this company.")).toBeTruthy();
    expect(state.listed).toEqual([{ accountIds: ["a2"], domain: "older.example" }]);
    await user.click(older.getByRole("button", { name: "older.example" }));
    await user.click(older.getByRole("button", { name: "Waiting on you" }));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Details: older.example");
    for (const account of ["a1", "a2"])
      for (const type of ["personal", "transactional", "notification", "newsletter", "promotion"])
        expect(state.sendersAsked).toContain(`${account}:${type}:waiting:oldest`);
  });

  // Guards: hundreds of senders loaded and drawn at once, or a list that stops at its first page.
  it("shows a page of senders at a time until every one is listed", async () => {
    setup({
      overviews: { all: sorted },
      senders: {
        "a1:personal:waiting": Array.from({ length: 120 }, (_, n) =>
          senderOf("a1", `s${n}.example`, 400 - n),
        ),
      },
    });
    const { user, sheet } = await openSheet();
    await sheet.findByText("s0.example");
    expect(sheet.getAllByRole("listitem")).toHaveLength(50);
    await user.click(sheet.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(sheet.getAllByRole("listitem")).toHaveLength(100));
    await user.click(sheet.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(sheet.getAllByRole("listitem")).toHaveLength(120));
    expect(sheet.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  // Guards: an empty sheet that reads as broken when nobody waits any more.
  it("says calmly that nobody needs you when the list is empty", async () => {
    setup({ overviews: { all: sorted } });
    const { sheet } = await openSheet();
    expect(await sheet.findByRole("heading", { name: "Nobody here needs you now." })).toBeTruthy();
  });
});

describe("the v5 Overview", () => {
  const glance = () => within(screen.getByRole("list", { name: "At a glance" }));
  const preview = () =>
    within(
      screen.getByRole("heading", { name: "Waiting on you" }).closest("section") as HTMLElement,
    );

  // Guards: Overview proposing a larger or differently named move than the Clean up page its button leads to.
  it("proposes the moves Clean up offers, not everything of a type", async () => {
    const user = userEvent.setup();
    const { router } = setup({
      overviews: { all: sorted },
      sections: { promotion: [35, 3, 3] },
    });
    const title = "Move 35 promotions you never open to the Trash";
    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.queryByText(/87|old promotion/)).toBeNull();
    await user.click(glance().getByRole("link", { name: /can go/ }));
    expect(await screen.findByRole("dialog", { name: "Moves" })).toBeTruthy();
    expect(router.state.location.href).toBe("/overview?move=all");
    expect(await screen.findByText(title)).toBeTruthy();
  });

  // Guards: a glance figure that looks clickable but goes nowhere, or goes somewhere else than its place.
  it("opens each glance figure's place: who waits in the sheet, what can go in Clean up", async () => {
    const user = userEvent.setup();
    const { router } = setup({ overviews: { all: sorted } });
    const waiting = await screen.findByRole("button", { name: /7\s?people waiting on you/ });
    expect(within(waiting).getByText("7")).toBeTruthy();
    await user.click(waiting);
    const sheet = await screen.findByRole("dialog", { name: "Waiting on you" });
    await user.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(glance().getByRole("link", { name: /can go/ }));
    expect(await screen.findByRole("dialog", { name: "Moves" })).toBeTruthy();
    expect(router.state.location.href).toBe("/overview?move=all");
  });

  // Guards: the preview losing the oldest, listing everyone, or See all opening anything but the sheet.
  it("previews the three oldest waiting, opening one person or everyone", async () => {
    const user = userEvent.setup();
    setup({
      overviews: { all: sorted },
      senders: {
        "a1:personal:waiting": [1, 2, 3, 4, 5].map((n) =>
          senderOf("a1", `s${n}.example`, 500 - n * 10),
        ),
      },
    });
    await screen.findByText("s1.example");
    expect(
      preview()
        .getAllByRole("listitem")
        .map((row) => row.textContent?.match(/s\d\.example/u)?.[0]),
    ).toEqual(["s1.example", "s2.example", "s3.example"]);
    await user.click(preview().getByRole("button", { name: "Details: s2.example" }));
    const person = await screen.findByRole("dialog", { name: "s2.example" });
    await user.click(within(person).getByRole("button", { name: "Waiting on you" }));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Details: s2.example");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(preview().getByRole("button", { name: "See all 7" }));
    expect(await screen.findByRole("dialog", { name: "Waiting on you" })).toBeTruthy();
  });

  // Guards: a blank rail when nobody waits, or a search run for nobody.
  it("says what will appear when nobody waits, without asking for senders", async () => {
    const state = setup({ overviews: { all: quiet } });
    await screen.findByRole("heading", { name: "Waiting on you" });
    expect(preview().getByText("Nobody is waiting on you")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "No plan today" })).toBeTruthy();
    expect(state.sendersAsked).toEqual([]);
  });

  // Guards: an empty plan column when the lead was the only step.
  it("says where new steps land when the lead was the whole plan", async () => {
    setup({ overviews: { all: { ...quiet, waiting: 2, toReview: 2, oldestWaitingDays: 1 } } });
    expect(await screen.findByRole("heading", { name: "Nothing else in the plan" })).toBeTruthy();
  });

  // Guards: a signed-out account the Overview never mentions, or Reconnect for another account.
  it("keeps the day's move while one account is signed out, and signs that one in again", async () => {
    const user = userEvent.setup();
    const state = setup({ overviews: { all: sorted } });
    state.needsReauth = [{ accountId: "a2", provider: "graph", reason: "auth-expired" }];
    await screen.findByRole("heading", { name: "Waiting on you" });
    expect(
      await voice().findByText("ann@work.example.test signed out, so I can’t read it."),
    ).toBeTruthy();
    // The other account's day is still said, and still acts.
    expect(document.querySelectorAll('[data-slot="masthead-say"]')).toHaveLength(1);
    expect(voice().getByRole("button", { name: "See who" })).toBeTruthy();
    await user.click(voice().getByRole("button", { name: "Reconnect Outlook" }));
    await waitFor(() => expect(state.reconnected).toEqual(["a2"]));
  });

  // Guards: a paused read the Overview hides or keeps moving, or Go on that does not resume the paused job.
  it("says a read is paused, holds the page still and goes on from the masthead", async () => {
    const user = userEvent.setup();
    const state = setup({ overviews: { all: sorted } });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "paused", processed: 2016 }];
    await screen.findByRole("heading", { name: "Waiting on you" });
    expect(await voice().findByText("Paused after 2,016 emails.")).toBeTruthy();
    const pochi = document.querySelector('[data-slot="masthead"] [data-slot="pochi-presence"]');
    expect(pochi?.getAttribute("data-animated")).toBe("false");
    expect(pochi?.querySelector('[class*="animate-"]')).toBeNull();
    await user.click(voice().getByRole("button", { name: "Resume" }));
    await waitFor(() => expect(state.resumed).toEqual(["j1"]));
  });
});

// Guards: an archive or unsubscribe sent without a press, or a press that does not say what it did or cannot be undone.
describe("Pochi's question", () => {
  const question = {
    accountId: "a1",
    senderHash: "hash",
    domain: "sunday.example",
    messageId: "m-1",
    emails: 25,
    canUnsubscribe: true,
  };

  const said = () => voice().getByRole("status").textContent;
  const confirmAnswer = async (user: ReturnType<typeof userEvent.setup>) => {
    const dialog = await screen.findByRole("dialog", { name: "Unsubscribe from sunday.example?" });
    await user.click(within(dialog).getByRole("button", { name: "Unsubscribe and archive 25" }));
  };

  it("asks, acts only on the press, then says what it did and undoes the archive", async () => {
    const state = setup({ overviews: { all: sorted }, question });
    const user = userEvent.setup();
    const press = await screen.findByRole("button", { name: "Unsubscribe and archive 25 emails…" });
    expect(voice().getByText("sunday.example: 25 emails, none opened")).toBeDefined();
    expect(state.pressed).toEqual([]);

    await user.click(press);
    expect(state.pressed).toEqual([]);
    await confirmAnswer(user);

    await waitFor(() =>
      expect(said()).toBe("Unsubscribed from sunday.example. 25 emails archived."),
    );
    expect(state.pressed).toEqual(["hash"]);
    await user.click(screen.getByRole("button", { name: "Undo archive" }));
    await waitFor(() => expect(said()).toMatch(/^Put back 25 emails.*You stay unsubscribed\.$/));
    expect(state.undone).toEqual(["batch_1"]);
  });

  it("names the person, not the host, for a sender on a free mail host", async () => {
    setup({ overviews: { all: sorted }, question: { ...question, domain: "gmail.com" } });
    expect(await screen.findByText("bob@gmail.com: 25 emails, none opened")).toBeDefined();
  });

  it("says when an offline press changed nothing, and keeps the question", async () => {
    setup({ overviews: { all: sorted }, question, offline: true });
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Unsubscribe and archive 25 emails…" }),
    );
    await confirmAnswer(user);

    await waitFor(() => expect(said()).toBe("You’re offline, so nothing changed."));
    expect(
      voice().getByRole("button", { name: "Unsubscribe and archive 25 emails…" }),
    ).toBeDefined();
  });

  it("offers archiving only without a way to unsubscribe, and Keep moves nothing", async () => {
    const state = setup({
      overviews: { all: sorted },
      question: { ...question, canUnsubscribe: false },
    });
    const user = userEvent.setup();
    await screen.findByRole("button", { name: "Archive 25 and new ones" });

    await user.click(screen.getByRole("button", { name: "Keep" }));

    await waitFor(() => expect(said()).toBe("Kept sunday.example."));
    expect(screen.queryByRole("button", { name: "Keep" })).toBeNull();
    expect([state.kept, state.pressed]).toEqual([["m-1"], []]);
  });

  it("says a sender still writes before asking anything new, and Stop keeps it", async () => {
    const late = {
      accountId: "a1",
      senderHash: "late",
      domain: "weekly.example",
      reason: "stillWrites" as const,
      justStarted: true,
    };
    const state = setup({ overviews: { all: sorted }, question, followed: [late] });
    const user = userEvent.setup();
    const stop = await screen.findByRole("button", { name: "Stop archiving…" });
    expect(voice().getByText("weekly.example still writes")).toBeDefined();
    expect(screen.queryByText("sunday.example: 25 emails, none opened")).toBeNull();

    await user.click(stop);
    expect(state.stoppedSenders).toEqual([]);
    const dialog = await screen.findByRole("dialog", { name: "Stop archiving weekly.example?" });
    await user.click(within(dialog).getByRole("button", { name: "Stop archiving" }));

    expect(await screen.findByText("sunday.example: 25 emails, none opened")).toBeDefined();
    expect(
      await screen.findByText("weekly.example is kept. Its new emails stay in your inbox."),
    ).toBeDefined();
    expect(state.stoppedSenders).toEqual(["late"]);
    expect(document.activeElement?.textContent).toContain("sunday.example: 25 emails, none opened");
  });
});
