// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

type Entry = OutputOf<"activity.list">["entries"][number];
const now = new Date().toISOString();
const entry = (over: Partial<Entry> & Pick<Entry, "actionId" | "kind">): Entry => ({
  messageCount: 3,
  changedCount: over.messageCount ?? 3,
  unsubscribed: 0,
  accounts: 1,
  restored: 0,
  senders: { total: 1, first: [{ accountId: "a1", messageId: "m1", domain: "shop.example" }] },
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
  detail?: OutputOf<"activity.detail">["senders"];
  undoResult?: Partial<OutputOf<"cleanup.undo">>;
  followed?: OutputOf<"cleanup.followedSenders">["senders"];
  stopped?: string[];
  cancelled?: InputOf<"cleanup.cancel">[];
  kept?: number;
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
  serveRpc(fromDomPort(port2), silentLogger, {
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
          entries:
            input.show === undefined ? entries : entries.filter((e) => e.kind === input.show),
          nextCursor: null,
          counts: { archive: 2, trash: 7, unsubscribe: 5 },
        };
      },
      "cleanup.followedSenders": () => ({ senders: server.followed ?? [] }),
      "cleanup.stopSender": ({ senderHash }) => {
        server.stopped = [...(server.stopped ?? []), senderHash];
        server.followed = (server.followed ?? []).filter((each) => each.senderHash !== senderHash);
        return { stopped: true };
      },
      "activity.detail": () => ({ senders: server.detail ?? [], nextCursor: null }),
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.map((messageId) => ({ messageId, name: `Name ${messageId}` })),
      }),
      "cleanup.cancel": (input) => {
        server.cancelled = [...(server.cancelled ?? []), input];
        return { cancelled: 3, kept: server.kept ?? 0 };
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
          ...server.undoResult,
        };
      },
      "settings.get": () => ({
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

const sender = (
  n: number,
  emails: number,
  over: Partial<OutputOf<"activity.detail">["senders"][number]> = {},
) => ({
  accountId: "a1",
  senderKey: `key${n}`,
  messageId: `m${n}`,
  domain: null,
  emails,
  undone: 0,
  unsubscribed: false,
  undo: "available" as const,
  ...over,
});

const server = (over: Partial<Server> = {}): Server => ({
  failList: false,
  undoGate: Promise.resolve(),
  ...over,
});

const row = (name: string | RegExp) => screen.findByRole("button", { name });

describe("activity screen", () => {
  // Guards: a row that loses its senders, or an unsubscribe row with an Undo button.
  it("names each row by its senders and says unsubscribe can't be undone", async () => {
    setup([
      entry({
        actionId: "act-1",
        kind: "archive",
        messageCount: 41,
        senders: {
          total: 5,
          first: [
            { accountId: "a1", messageId: "m1", domain: null },
            { accountId: "a1", messageId: "m2", domain: null },
          ],
        },
        automatic: true,
      }),
      entry({ actionId: "act-2", kind: "unsubscribe", messageCount: 5, undo: "irreversible" }),
    ]);
    expect(await row("Archived 41 emails Name m1, Name m2 +3")).toBeTruthy();
    expect(screen.getByText("Automatic")).toBeTruthy();
    expect(screen.getByText("Can’t be undone")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
  });

  // Guards: a tile that never reaches the worker, or a filter that cannot be cleared.
  it("filters by a tile and clears it with the same tile", async () => {
    const { shown, router } = setup([
      entry({ actionId: "act-1", kind: "archive", messageCount: 2 }),
      entry({ actionId: "act-2", kind: "trash", messageCount: 7 }),
    ]);
    const trash = await screen.findByRole("button", { name: /^Trash/ });
    await userEvent.click(trash);
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Archived 2/ })).toBeNull());
    expect(shown.at(-1)).toMatchObject({ show: "trash" });
    expect(router.state.location.search).toMatchObject({ show: "trash" });
    await userEvent.click(screen.getByRole("button", { name: /^Trash/ }));
    expect(await row(/^Archived 2/)).toBeTruthy();
  });

  // Guards: a sheet that drops the skipped sender's pick, or a count that does not follow the picks.
  it("opens a row, picks every sender, and undoes all but the unpicked one", async () => {
    const { undone, router } = setup(
      [entry({ actionId: "act-1", batchId: "b1", kind: "archive", messageCount: 26 })],
      server({ detail: [sender(1, 14), sender(2, 12)] }),
    );
    await userEvent.click(await row(/^Archived 26/));
    const sheet = await screen.findByRole("dialog", { name: "26 archived" });
    expect(await within(sheet).findByRole("button", { name: "Undo 26" })).toBeTruthy();
    const boxes = await within(sheet).findAllByRole("button", { pressed: true });
    expect(boxes).toHaveLength(2);
    await userEvent.click(await within(sheet).findByRole("button", { name: /Name m2/ }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Undo 14" }));
    await waitFor(() =>
      expect(undone).toEqual([
        { batchId: "b1", senders: [{ accountId: "a1", senderKey: "key1" }] },
      ]),
    );
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty("open"));
  });

  // Guards: a sheet that Escape does not close, or an unsubscribe shown with a box or an Undo.
  it("says unsubscribe is final and closes on Escape", async () => {
    setup(
      [entry({ actionId: "act-1", kind: "unsubscribe", messageCount: 1, undo: "irreversible" })],
      server({ detail: [sender(1, 1, { undo: "irreversible", unsubscribed: true })] }),
    );
    await userEvent.click(await row(/^Unsubscribed from 1 sender/));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Unsubscribes can’t be undone.")).toBeTruthy();
    expect(await within(sheet).findByText("Name m1")).toBeTruthy();
    expect(within(sheet).queryByRole("button", { name: /^Undo/ })).toBeNull();
    expect(within(sheet).queryByRole("button", { pressed: true })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  // Guards: a partial action or a half-finished undo that reads as done.
  it("notes what did not change, what was put back and what did not finish", async () => {
    setup([
      entry({
        actionId: "act-1",
        kind: "trash",
        messageCount: 4,
        changedCount: 3,
        outcome: "partial",
      }),
      entry({ actionId: "act-2", kind: "archive", undoFailed: true, restored: 2 }),
      entry({
        actionId: "act-3",
        kind: "archive",
        messageCount: 4,
        changedCount: 0,
        outcome: "failed",
        undo: "unavailable",
        senders: { total: 0, first: [] },
      }),
    ]);
    expect(await screen.findByText("1 unchanged")).toBeTruthy();
    expect(screen.getByText("Undo incomplete")).toBeTruthy();
    expect(screen.getByText("2 put back")).toBeTruthy();
    expect(screen.getByText("Couldn’t change 4 emails")).toBeTruthy();
  });

  // Guards: a partial undo toasted as a success.
  it("says how many an incomplete undo put back", async () => {
    setup(
      [entry({ actionId: "act-1", kind: "trash", messageCount: 5 })],
      server({ undoResult: { failed: 1, emailsUndone: 3, emailsRemaining: 2 } }),
    );
    await userEvent.click(await row("Undo"));
    expect(await screen.findByText("Put back 3 emails. Not put back: 2.")).toBeTruthy();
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
      undoResult: { emailsUndone: 742 },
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

  // Guards: an Undo toast that lets an unsubscribe pass for undone.
  it("says after Undo that you stay unsubscribed", async () => {
    setup(
      [entry({ actionId: "act-1", kind: "archive", messageCount: 49, unsubscribed: 2 })],
      server({ undoResult: { emailsUndone: 49 } }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Undo archive" }));
    expect(
      await screen.findByText(
        "Put back 49 emails. They’re where they were before. You stay unsubscribed.",
      ),
    ).toBeTruthy();
  });

  // Guards: a sender archived on arrival with no reason shown, or a Stop that stops another one.
  it("lists senders archived as they arrive, and Stop removes that one", async () => {
    const followed = (domain: string, reason: "stillWrites" | "noUnsubscribe" | "failed") => ({
      accountId: "a1",
      senderHash: domain,
      domain,
      reason,
      justStarted: false,
    });
    const state = server({
      followed: [
        followed("a.example", "stillWrites"),
        followed("b.example", "noUnsubscribe"),
        followed("c.example", "failed"),
      ],
    });
    setup([entry({ actionId: "act-1", kind: "archive" })], state);
    const list = await screen.findByRole("region", { name: "Archived as they arrive" });
    for (const reason of [
      "Kept writing after you unsubscribed",
      "No way to unsubscribe",
      "Unsubscribing didn’t work",
    ])
      expect(within(list).getByText(reason)).toBeTruthy();

    await userEvent.click(
      within(list).getByRole("button", { name: "Stop archiving b.example and keep it" }),
    );

    expect(state.stopped).toBeUndefined();
    const dialog = await screen.findByRole("dialog", { name: "Stop archiving b.example?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Stop archiving" }));

    await waitFor(() => expect(within(list).queryByText("b.example")).toBeNull());
    expect(state.stopped).toEqual(["b.example"]);
    expect(document.activeElement?.textContent).toBe("Archived as they arrive");
  });

  // Guards: a waiting move with no way to cancel it, or a Cancel offered when it may already be sent.
  it("offers to cancel only a waiting move that never left", async () => {
    const user = userEvent.setup();
    const waiting = { outcome: "pending" as const, changedCount: 0 };
    const server: Server = { failList: false, undoGate: Promise.resolve(), kept: 3 };
    setup(
      [
        entry({ actionId: "act_1", batchId: "b1", kind: "trash", undo: "cancellable", ...waiting }),
        entry({ actionId: "act_2", kind: "archive", undo: "unavailable", ...waiting }),
      ],
      server,
    );
    await user.click(await screen.findByRole("button", { name: "Don’t move" }));
    expect(screen.getByText("Waiting")).toBeTruthy();
    await waitFor(() => expect(server.cancelled).toEqual([{ batchId: "b1" }]));
    expect(await screen.findByText(/some may already have been sent/u)).toBeTruthy();
  });
});
