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
  outcome: "applied",
  undoFailed: false,
  at: now,
  undo: "available",
  ...over,
});

type Server = { failList: boolean; undoGate: Promise<void> };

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
      "activity.list": (input) => {
        if (server.failList) throw new Error("worker unavailable");
        shown.push(input);
        return {
          entries: input.show === undefined ? entries : entries.filter((e) => e.undoFailed),
          nextCursor: null,
          counts: { undo: 2, look: 1 },
          days: Array.from({ length: 30 }, (_, i) => ({
            date: `2026-11-${String(i + 1).padStart(2, "0")}`,
            emails: i,
          })),
        };
      },
      "cleanup.undo": async (input) => {
        await server.undoGate;
        undone.push(input);
        return { undone: 1, alreadyUndone: 0, irreversible: 0, notApplied: 0, failed: 0 };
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
  return { undone, shown };
};

describe("activity screen (#138)", () => {
  // Guards: a confirmation on two accounts shown as two rows, an Undo that bypasses cleanup.undo, or an unsubscribe with an Undo button.
  it("shows one confirmation as one row, undoes it as one batch, and offers no undo for an unsubscribe", async () => {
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
    expect(await screen.findByText("Left 3 senders and archived 28 emails")).toBeTruthy();
    expect(screen.getByText(/^2 accounts · /)).toBeTruthy();
    expect(screen.getByText("Unsubscribe is final")).toBeTruthy();
    expect(screen.getByText("Unsubscribed from 5 senders")).toBeTruthy();
    expect(screen.getByText("Can’t be undone")).toBeTruthy();
    expect(screen.getByText("Undone")).toBeTruthy();
    expect(screen.getByText("Undo unavailable")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
    expect(screen.getByRole("table", { name: /changed in 30 days/ })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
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
    expect(
      screen.getByText(/wasn’t confirmed\. Check your mail, then pick them again/),
    ).toBeTruthy();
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
    expect(
      screen.getByText("The other 3 didn’t change. Undo puts back only the 1 that did."),
    ).toBeTruthy();
    expect(screen.getByText("Archived 2 emails")).toBeTruthy();
    expect(
      screen.getByText(/Undo didn’t finish: some emails may not have moved back/),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Undo 1" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
  });

  // Guards: an empty log that renders a blank page, or one that does not say what will appear there.
  it("shows the empty state with how a line gets here", async () => {
    setup([]);
    expect(await screen.findByRole("status", { name: "Nothing yet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "See Pochi’s plan" })).toBeTruthy();
    expect(screen.getByText("How a line gets here")).toBeTruthy();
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
});
