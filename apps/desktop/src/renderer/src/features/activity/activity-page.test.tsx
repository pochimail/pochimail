// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(cleanup);

type Entry = OutputOf<"activity.list">["entries"][number];
const now = new Date().toISOString();
const entry = (over: Partial<Entry> & Pick<Entry, "actionId" | "kind">): Entry => ({
  messageCount: 3,
  changedCount: over.messageCount ?? 3,
  unsubscribed: 0,
  accounts: 1,
  automatic: false,
  outcome: "applied",
  undoFailed: false,
  at: now,
  undo: "available",
  ...over,
});

type Server = {
  failList: boolean;
  undoGate: Promise<void>;
  listGate?: Promise<void>;
  started?: boolean;
  look?: number;
};

const setup = (
  entries: Entry[],
  server: Server = { failList: false, undoGate: Promise.resolve() },
) => {
  const shown: InputOf<"activity.list">[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const undone: InputOf<"cleanup.undo">[] = [];
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () => [{ id: "a1", provider: "google" as const, displayName: "Account" }],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "activity.started": () => ({ started: server.started ?? entries.length > 0 }),
      "activity.list": async (input) => {
        await server.listGate;
        if (server.failList) throw new Error("worker unavailable");
        shown.push(input);
        return {
          entries: input.show === undefined ? entries : entries.filter((e) => e.undoFailed),
          nextCursor: null,
          counts: { undo: 2, look: server.look ?? 1 },
          days: Array.from({ length: 30 }, (_, i) => ({
            date: `2026-11-${String(i + 1).padStart(2, "0")}`,
            emails: i,
          })),
        };
      },
      "cleanup.undo": async (input) => {
        await server.undoGate;
        undone.push(input);
        return {
          undone: 1,
          alreadyUndone: 0,
          irreversible: 0,
          notApplied: 0,
          failed: 0,
          emailsUndone: 1,
          emailsRemaining: 0,
        };
      },
      "settings.get": () => ({
        rules: [],
        notifications: true,
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/activity"] },
  );
  render(<App workerClient={client} router={router} />);
  return { undone, shown, router };
};

describe("activity screen", () => {
  // Guards: a confirmation on two accounts shown as two rows, an Undo that bypasses cleanup.undo, or an unsubscribe with an Undo button or a loud warning.
  it("shows one confirmation as one row, undoes its archive as one batch, and says unsubscribe is final", async () => {
    const { undone } = setup([
      entry({
        actionId: "act-1",
        batchId: "b1",
        kind: "archive",
        messageCount: 28,
        unsubscribed: 3,
        accounts: 2,
      }),
      entry({ actionId: "act-3", kind: "unsubscribe", messageCount: 5, undo: "irreversible" }),
      entry({ actionId: "act-4", kind: "archive", outcome: "undone", undo: "unavailable" }),
      entry({ actionId: "act-5", kind: "trash", undo: "unavailable" }),
    ]);
    expect(await screen.findByText("Unsubscribed from 3 senders, archived 28 emails")).toBeTruthy();
    expect(screen.getByText("2 accounts")).toBeTruthy();
    expect(screen.getAllByText("Can’t be undone")).toHaveLength(2);
    expect(screen.getByText("Unsubscribed from 5 senders")).toBeTruthy();
    expect(screen.getByText("Undone")).toBeTruthy();
    expect(screen.getByText("Undo unavailable")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.getByRole("table", { name: /changed in 30 days/ })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Undo archive" }));
    await waitFor(() => expect(undone).toEqual([{ batchId: "b1" }]));
  });

  // Guards: a filter that never reaches the worker, or filters without their counts.
  it("filters by Can undo and Needs a look", async () => {
    const { shown } = setup([
      entry({ actionId: "act-1", kind: "archive", messageCount: 2 }),
      entry({ actionId: "act-2", kind: "trash", messageCount: 7, undoFailed: true }),
    ]);
    expect(await screen.findByText("Archived 2 emails")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "Needs a look 1" }));
    await waitFor(() => expect(screen.queryByText("Archived 2 emails")).toBeNull());
    expect(screen.getByText("Moved 7 emails to the Trash")).toBeTruthy();
    expect(shown.at(-1)).toMatchObject({ show: "look" });
    expect(screen.getByRole("radio", { name: "Can undo 2" })).toBeTruthy();
  });

  // Guards: a 30-day strip that disappears when a filter leaves no row.
  it("keeps the 30-day strip when a filter has no row", async () => {
    setup([entry({ actionId: "act-1", kind: "archive", messageCount: 2 })]);
    expect(await screen.findByText("Archived 2 emails")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "Needs a look 1" }));
    expect(await screen.findByText("Nothing here right now.")).toBeTruthy();
    expect(screen.getByRole("table", { name: /changed in 30 days/ })).toBeTruthy();
  });

  // Guards: an Undo offered when nothing changed, a partial failure counted as all failed, or a failed undo read as a failed action.
  it("says what failed and offers Undo only for what changed", async () => {
    setup([
      entry({
        actionId: "act-1",
        kind: "archive",
        messageCount: 4,
        changedCount: 0,
        outcome: "failed",
        undo: "unavailable",
      }),
    ]);
    expect(await screen.findByText("Couldn’t change 4 emails")).toBeTruthy();
    expect(screen.getByText(/Not confirmed\. Check your email and try again/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    cleanup();

    setup([
      entry({
        actionId: "act-2",
        kind: "trash",
        messageCount: 4,
        changedCount: 1,
        outcome: "partial",
      }),
      entry({ actionId: "act-3", kind: "archive", messageCount: 2, undoFailed: true }),
    ]);
    expect(await screen.findByText("Changed 1 of 4 emails")).toBeTruthy();
    expect(screen.getByText("3 didn’t change. Undo restores the 1 that did.")).toBeTruthy();
    expect(screen.getByText("Archived 2 emails")).toBeTruthy();
    expect(
      screen.getByText(/Undo didn’t finish: some emails may not have moved back/),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Undo 1" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
  });

  // Guards: a skeleton with no value coming while the first read keeps the worker busy and nothing was done yet.
  it("shows Nothing done yet while the list is still loading and nothing was done", async () => {
    setup([], {
      failList: false,
      undoGate: Promise.resolve(),
      listGate: new Promise(() => {}),
      started: false,
    });
    expect(await screen.findByRole("status", { name: "Nothing yet" })).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Loading your activity" })).toBeNull();
  });

  // Guards: the same Undo sent twice because the screen was left and opened again while it was still running.
  it("keeps Undo disabled while one is running, also after leaving the screen", async () => {
    const { router } = setup([entry({ actionId: "act-1", kind: "archive", messageCount: 2 })], {
      failList: false,
      undoGate: new Promise(() => {}),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await router.navigate({ to: "/overview" });
    await router.navigate({ to: "/activity" });
    const again = await screen.findByRole<HTMLButtonElement>("button", { name: "Undo" });
    expect(again.disabled).toBe(true);
  });

  // Guards: full dates for recent days, or a Needs a look filter offered with nothing in it.
  it("heads days as Today, Yesterday and Earlier this month, and hides Needs a look at 0", async () => {
    const now = new Date();
    const daysAgo = (days: number) =>
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12).toISOString();
    setup(
      [
        entry({ actionId: "act-1", kind: "archive", messageCount: 2 }),
        entry({ actionId: "act-2", kind: "trash", messageCount: 5, at: daysAgo(1) }),
      ],
      { failList: false, undoGate: Promise.resolve(), look: 0 },
    );
    expect(await screen.findByRole("heading", { level: 2, name: "Today" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Yesterday" })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /Needs a look/ })).toBeNull();
    expect(screen.getByRole("radio", { name: "Can undo 2" })).toBeTruthy();
  });

  // Guards: an empty log that renders a blank page, or one that does not say what will appear there.
  it("shows the empty state with one way to Overview", async () => {
    setup([]);
    expect(await screen.findByRole("status", { name: "Nothing yet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go to Overview" })).toBeTruthy();
  });

  // Guards: an Undo with no sign it is running, invented progress, or no word on where the emails went.
  it("shows the row being undone, then says the emails are back", async () => {
    let open = () => {};
    const undoGate = new Promise<void>((resolve) => {
      open = resolve;
    });
    setup([entry({ actionId: "act-1", kind: "trash", messageCount: 742 })], {
      failList: false,
      undoGate,
    });
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    const bar = await screen.findByRole("progressbar", { name: "Putting back 742 emails…" });
    expect(bar.getAttribute("aria-valuenow")).toBeNull();
    open();
    expect(
      await screen.findByText("Put back 742 emails. They’re where they were before."),
    ).toBeTruthy();
  });

  // Guards: a failed refresh that wipes the list already on screen.
  it("keeps the list next to the error when a refresh fails, and Retry brings it back", async () => {
    const server = { failList: false, undoGate: Promise.resolve() };
    setup([entry({ actionId: "act-1", kind: "archive", messageCount: 2 })], server);
    const undo = await screen.findByRole("button", { name: "Undo" });
    server.failList = true;
    await userEvent.click(undo);
    expect(await screen.findByText(/couldn’t refresh your activity/)).toBeTruthy();
    expect(screen.getByText("Archived 2 emails")).toBeTruthy();
    server.failList = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByText(/couldn’t refresh your activity/)).toBeNull());
    expect(screen.getByText("Archived 2 emails")).toBeTruthy();
  });

  // Guards: an Undo that claims an unsubscribe was undone, or "you stay unsubscribed" where none was sent.
  it("says you stay unsubscribed only for batches whose unsubscribe was sent", async () => {
    const done = { kind: "archive", outcome: "undone", undo: "unavailable" } as const;
    setup([
      entry({ ...done, actionId: "act-1", unsubscribed: 2 }),
      entry({ actionId: "act-2", kind: "trash", unsubscribed: 1, undoFailed: true }),
      entry({ actionId: "act-3", kind: "unsubscribe", undo: "irreversible" }),
      entry({ ...done, actionId: "act-4" }),
    ]);
    expect(await screen.findByText("You stay unsubscribed.")).toBeTruthy();
    expect(
      screen.getByText(
        "Undo didn’t finish: some emails may not have moved back. You stay unsubscribed. Try Undo again.",
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("You stay unsubscribed.")).toHaveLength(1);
    expect(screen.getByText(/Trash empties after about 30 days/)).toBeTruthy();
  });

  // Guards: an Undo toast that lets an unsubscribe pass for undone.
  it("says after Undo that you stay unsubscribed", async () => {
    setup([entry({ actionId: "act-1", kind: "archive", messageCount: 49, unsubscribed: 2 })]);
    await userEvent.click(await screen.findByRole("button", { name: "Undo archive" }));
    expect(
      await screen.findByText(
        "Put back 49 emails. They’re where they were before. You stay unsubscribed.",
      ),
    ).toBeTruthy();
  });
});
