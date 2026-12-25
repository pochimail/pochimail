// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { clearScanFailure, recordScanFailure } from "#renderer/lib/scan-failure.ts";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";

afterEach(() => {
  cleanup();
  clearScanFailure();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

type Jobs = OutputOf<"scan.status">;
const READING: Jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 41_200 }];

const line = (emails: number, senders: number, unsubscribable = senders) => ({
  emails,
  senders,
  sizeBytes: emails * 20_000,
  unsubscribable,
});
const SURE = {
  notification: [52, 6, 6],
  newsletter: [33, 9, 7],
  promotion: [28, 11, 11],
} as const;

const ACCOUNTS = [
  { id: "a1", provider: "google" as const, displayName: "Account" },
  {
    id: "a2",
    provider: "google" as const,
    displayName: "work-account@a-very-long-example-domain.example",
  },
];

interface Mailbox {
  readonly jobs?: Jobs;
  readonly accounts?: number;
  readonly read?: readonly string[];
  readonly lost?: readonly string[];
  readonly sure?: number;
  readonly calls?: Partial<Record<keyof typeof SURE, ReturnType<typeof line>>>;
  readonly digest?: "read" | "pending" | "failed";
  readonly started?: boolean | "pending";
}

function setup(
  path = "/cleanup",
  {
    jobs = [],
    accounts = 1,
    read = ["a1", "a2"],
    lost = [],
    sure = 1,
    digest = "read",
    calls = {},
    started = true,
  }: Mailbox = {},
) {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () => ACCOUNTS.slice(0, accounts),
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: true,
        needsReauth: lost.map((accountId) => ({ accountId, provider: "google" })),
      }),
      "digest.get": async ({ accountId }: InputOf<"digest.get">) => {
        if (digest === "pending") await new Promise(() => undefined);
        if (digest === "failed") throw new Error("digest");
        return {
          ready: true,
          itemCount: 0,
          archived: 0,
          saved: 0,
          unsubscribed: 0,
          ...(accountId !== undefined && read.includes(accountId)
            ? { generatedAt: "2026-12-01T10:00:00.000Z" }
            : {}),
        };
      },
      "activity.started": async () => {
        if (started === "pending") await new Promise(() => undefined);
        return { started: started === true };
      },
      "activity.list": () => ({
        entries: [],
        nextCursor: null,
        counts: { undo: 0, look: 0 },
        days: Array.from({ length: 30 }, (_, i) => ({
          date: `2026-11-${String(i + 1).padStart(2, "0")}`,
          emails: i === 29 ? 60_040 : 0,
        })),
      }),
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 52,
        newsletter: 33,
        promotion: 28,
      }),
      "mailbox.unclassified": () => 0,
      "settings.get": () => DEFAULT_APP_SETTINGS,
      "scan.status": () => jobs,
      "review.section": ({ type }: InputOf<"review.section">) => {
        const [emails, senders, unsubscribable] = SURE[type as keyof typeof SURE];
        return {
          sure: line(emails * sure, senders * sure, unsubscribable * sure),
          call:
            calls[type as keyof typeof SURE] ?? (type === "newsletter" ? line(31, 4) : line(0, 0)),
          kept: line(0, 0),
          protected: line(46, 2),
        };
      },
      "documents.kinds": () => ({
        kinds: [
          { kind: "invoice" as const, count: 12, saved: sure === 0 ? 12 : 2, destination: null },
        ],
        fallback: null,
        folders: { default: null, kinds: {} },
        unread: 0,
        unreachable: null,
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return router;
}

describe("Clean up page", () => {
  // Guards: a move that opens another kind than the one it names, moves out of order, or a second pick
  it("lists one move per kind, biggest first, the first one Pochi's pick", async () => {
    const router = setup();
    const moves = await screen.findByRole("region", { name: "Three moves, biggest first" });
    expect(screen.getAllByText("Pochi’s pick")).toHaveLength(1);
    expect(within(moves).getAllByRole("listitem")[0]?.textContent).toContain("Pochi’s pick");
    const links = within(moves).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Review 6 senders",
      "Review 9 senders",
      "Review 11 senders",
      "Open in Documents",
      "Start",
    ]);
    expect(screen.getByText("Three moves clear 113 emails. The rest stays.")).toBeTruthy();
    expect(screen.getByText("Archive 52 alert emails")).toBeTruthy();
    expect(screen.getByText("Leave 7 newsletters you never open")).toBeTruthy();
    expect(screen.getByText("Save 10 documents only in your email")).toBeTruthy();

    await userEvent.click(screen.getByRole("link", { name: "Review 9 senders" }));
    expect(router.state.location.pathname).toBe("/type/newsletter");
  });

  // Guards: a "Your call" figure summing several kinds while its Start opens only one of them.
  it("names each kind left to your call with the count its Start opens", async () => {
    const router = setup("/cleanup", { calls: { notification: line(78, 5) } });
    const titleOf = (count: number) =>
      `Your call: ${count} emails from senders you open now and then`;
    const row = (count: number) =>
      within(screen.getByText(titleOf(count)).closest("li") as HTMLElement);
    expect(await screen.findByText(titleOf(78))).toBeTruthy();
    expect(row(78).getByText(/^Alert emails · /)).toBeTruthy();
    expect(row(31).getByText(/^Newsletters · /)).toBeTruthy();
    expect(screen.queryByText(titleOf(109))).toBeNull();
    await userEvent.click(row(78).getByRole("link", { name: "Start" }));
    expect(router.state.location.pathname).toBe("/type/notification");
  });

  // Guards: a move offered before the read ends, or a read with no word of what comes next
  it("holds every move with Wait while the first read runs, and offers none by its URL", async () => {
    setup("/cleanup", { jobs: READING, read: [] });
    expect(
      await screen.findByText("Moves are taking shape: 41,200 emails read so far."),
    ).toBeTruthy();
    expect(screen.getByRole("listitem", { current: "step" }).textContent).toContain("now");
    const moves = await screen.findByRole("region", { name: "Taking shape" });
    expect(within(moves).queryAllByRole("link")).toEqual([]);
    const waits = within(moves).getAllByRole("button", { name: "Wait" });
    expect(waits.map((wait) => wait.hasAttribute("disabled"))).toEqual([true, true, true]);
    cleanup();

    setup("/type/newsletter", { jobs: READING, read: [] });
    expect(
      await screen.findByText("Moves are taking shape: 41,200 emails read so far."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "All moves" })).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  // Guards: a routine check of new mail that hides the moves of a mailbox already read
  it("offers every move during a check once a read has finished", async () => {
    setup("/cleanup", { jobs: READING });
    const moves = await screen.findByRole("region", { name: "Three moves, biggest first" });
    expect(within(moves).getAllByRole("link")).toHaveLength(5);
  });

  // Guards: a first read that failed and leaves Clean up locked with no word of why
  it("says the read stopped and offers what it read", async () => {
    recordScanFailure("unknown", "a1");
    setup("/cleanup", { read: [] });
    expect(await screen.findByText("The read stopped before the end.")).toBeTruthy();
    expect(
      screen.getByText(
        "Something interrupted the scan. Nothing was changed. The moves below count only what I read.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Retry/ })).toBeTruthy();
    const moves = screen.getByRole("region", { name: "Three moves, biggest first" });
    expect(within(moves).getAllByRole("link")).toHaveLength(5);
  });

  // Guards: an account added after another finished, whose partial read is offered as moves
  it("holds every move while a newly added account reads", async () => {
    setup("/cleanup", {
      accounts: 2,
      read: ["a1"],
      jobs: [{ accountId: "a2", jobId: "j2", status: "running", processed: 900 }],
    });
    expect(await screen.findByText("Moves are taking shape: 900 emails read so far.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Review/ })).toBeNull();
    cleanup();
  });

  // Guards: "reading" said of an account that no scan is reading.
  it("claims no read for an unfinished account that no scan reads", async () => {
    setup("/cleanup", { accounts: 2, read: ["a1"] });
    await screen.findAllByRole("link", { name: /^Review/ });
    expect(screen.queryByText(/Moves are taking shape/)).toBeNull();
  });

  // Guards: a cleared mailbox that reads as an empty page instead of what was done and what is left
  it("says every move is done, with the month's cleared emails and the call left", async () => {
    const router = setup("/cleanup", { sure: 0 });
    expect(await screen.findByText("Nothing to clear. Every move is done.")).toBeTruthy();
    expect(
      await screen.findByText(
        "In the last 30 days you cleared 60,040 emails. New mail shows up here after each check.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Review/ })).toBeNull();
    expect(screen.getByRole("status", { name: /^New moves land here/ })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Next time" })).toBeTruthy();
    await userEvent.click(screen.getByRole("link", { name: "Go through your call" }));
    expect(router.state.location.pathname).toBe("/type/newsletter");
  });

  // Guards: "Every move is done" said of a mailbox where no move ever existed, or said before the answer is known
  it("says nothing is to clear yet until a first move, and nothing while that is unknown", async () => {
    setup("/cleanup", { sure: 0, started: false });
    expect(await screen.findByText("Nothing to clear yet.")).toBeTruthy();
    expect(screen.queryByText("Nothing to clear. Every move is done.")).toBeNull();
    cleanup();

    setup("/cleanup", { sure: 0, started: "pending" });
    expect(await screen.findByRole("region", { name: "Next time" })).toBeTruthy();
    expect(screen.queryByText(/Nothing to clear/)).toBeNull();
  });

  // Guards: a mailbox that never had a move told that email piles up "again", or sent to an empty Activity
  it("says nothing happened before and links no Activity until a first move", async () => {
    setup("/cleanup", { sure: 0, started: false });
    expect(await screen.findByText("Nothing to clear yet.")).toBeTruthy();
    expect(screen.queryByText(/piles up again/)).toBeNull();
    expect(screen.queryByRole("link", { name: "See it in Activity" })).toBeNull();
    cleanup();

    setup("/cleanup", { sure: 0 });
    expect(await screen.findByRole("link", { name: "See it in Activity" })).toBeTruthy();
  });

  // Guards: a signed-out account whose emails silently drop out of the moves, or that blocks the others
  it("names a signed-out account with Sign in again and keeps the other moves ready", async () => {
    setup("/cleanup", { accounts: 2, lost: ["a2"] });
    const moves = await screen.findByRole("region", { name: "Three moves, biggest first" });
    expect(
      within(moves).getByText("work-account@a-very-long-example-domain.example signed out"),
    ).toBeTruthy();
    expect(within(moves).getByRole("button", { name: "Sign in again" })).toBeTruthy();
    expect(within(moves).getAllByRole("link", { name: /^Review/ })).toHaveLength(3);
  });

  // Guards: "Every move is done" while a signed-out account still waits, with no way to sign in again
  it("keeps the signed-out row instead of saying every move is done", async () => {
    setup("/cleanup", { accounts: 2, lost: ["a2"], sure: 0 });
    expect(await screen.findByRole("button", { name: "Sign in again" })).toBeTruthy();
    expect(screen.queryByText("Nothing to clear. Every move is done.")).toBeNull();
  });

  // Guards: an account signed out before its first read ended holding every move with no way out
  it("leaves a signed-out account out of the hold, so the other moves stay ready", async () => {
    setup("/cleanup", { accounts: 2, read: ["a1"], lost: ["a2"] });
    const moves = await screen.findByRole("region", { name: "Three moves, biggest first" });
    expect(within(moves).getAllByRole("link", { name: /^Review/ })).toHaveLength(3);
    expect(within(moves).getByRole("button", { name: "Sign in again" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Wait" })).toBeNull();
  });

  // Guards: moves offered while it is not yet known whether each account finished its read
  it("offers no move until every account's read is known, and says so when it cannot be read", async () => {
    setup("/cleanup", { digest: "pending" });
    await screen.findByRole("heading", { level: 1, name: "Clean up" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByRole("link", { name: /^Review/ })).toBeNull();
    cleanup();

    setup("/cleanup", { digest: "failed" });
    expect(
      await screen.findByText("I couldn’t read your moves.", {}, { timeout: 10_000 }),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Review/ })).toBeNull();
  });

  // Guards: the OS reduced-motion preference stopping Pochi's breathing and the shimmer, or a paused read that keeps them looping.
  it("keeps the loops under the OS reduced-motion preference while Pochi reads, and freezes them all when the read is paused", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    setup("/cleanup", { jobs: READING, read: [] });
    await screen.findByRole("region", { name: "Taking shape" });
    const page = screen.getByRole("main");
    expect(page.querySelector(".animate-presence-breathe")).not.toBeNull();
    expect(page.querySelector(".animate-skeleton-shimmer")).not.toBeNull();
    cleanup();

    setup("/cleanup", {
      jobs: [{ accountId: "a1", jobId: "j1", status: "paused", processed: 41_200 }],
      read: [],
    });
    await screen.findByText("Reading is paused: 41,200 emails read so far.");
    expect(screen.getByRole("main").querySelector('[class*="animate-"]')).toBeNull();
  });
});
