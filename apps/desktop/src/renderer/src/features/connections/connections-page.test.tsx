// @vitest-environment jsdom

import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  led.length = 0;
  listeners.length = 0;
  saving = Promise.resolve();
  held = [{ accountId: "g", mark: null }];
  toast.dismiss();
  cleanup();
  vi.unstubAllGlobals();
});

type Connections = OutputOf<"connections.list">["connections"];
type Sent = (
  | InputOf<"connections.dismiss">
  | InputOf<"connections.restore">
  | InputOf<"connections.mark">
  | InputOf<"connections.restoreMarks">
)[];

const connection = (domain: string, accountId: string, closed = false): Connections[number] => ({
  domain,
  closed,
  shelf: closed ? "closed" : "recent",
  mark: null,
  proof: {
    kind: closed ? "account-closed" : "password-reset",
    accountId,
    messageId: `m-${domain.replace(".", "-")}`,
    receivedAt: "2026-02-03T00:00:00.000Z",
  },
});

const summary = {
  emails: 52,
  opened: 0,
  lastReceivedAt: "2026-02-03T00:00:00.000Z",
  documents: 0,
  unopenedNewsletters: 24,
};

type Files = OutputOf<"documents.files">["files"];
type Senders = OutputOf<"review.senders">["items"];
/** The companies each list read was asked to lead with. */
const led: (readonly string[] | undefined)[] = [];
/** Saving a choice waits on this. */
let saving = Promise.resolve();
/** The marks each account held before the one being saved. */
let held: OutputOf<"connections.mark">["was"] = [{ accountId: "g", mark: null }];
/** Every listener on app events. */
const listeners: ((event: { type: "ActionUndone"; actionId: string }) => void)[] = [];
/** Tells the app that the mailbox changed, as a scan does. */
const changeMailbox = () => {
  for (const emit of listeners) emit({ type: "ActionUndone", actionId: "action_1" });
};

const holdSaves = () => {
  let settle = { save: () => {}, refuse: () => {} };
  saving = new Promise((resolve, reject) => {
    settle = { save: resolve, refuse: () => reject(new Error("not saved")) };
  });
  return settle;
};

const sender = (
  senderKey: string,
  messageId: string,
  over: Partial<Senders[number]> = {},
): Senders[number] => ({
  accountId: "g",
  senderKey,
  domain: "bank.example",
  senders: 1,
  messageId,
  emails: 2,
  firstAt: "2026-01-03T00:00:00.000Z",
  lastAt: "2026-02-03T00:00:00.000Z",
  sizeBytes: 100,
  protectedMail: false,
  hasProtected: false,
  suspicious: false,
  kept: false,
  canUnsubscribe: true,
  opened: 0,
  confidence: "sure",
  actionableEmails: 2,
  actionableBytes: 100,
  archivableEmails: 2,
  archivableBytes: 100,
  ...over,
});

const open = (
  connections: Connections,
  sent: Sent = [],
  reading = false,
  files: Files = [],
  failures: { next: number } = { next: 0 },
  senders: Senders = [],
  senderNames = async () => ({ status: "ok" as const, names: [] }),
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [
        { id: "g", provider: "gmail" as const, displayName: "a@example.test" },
        { id: "m", provider: "graph" as const, displayName: "b@example.test" },
      ],
      // Answers after the accounts do, as a busy worker can.
      "scan.status": async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return reading
          ? [{ accountId: "g", jobId: "job", status: "running" as const, processed: 0 }]
          : [];
      },
      "digest.get": () => ({
        ready: true,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        ...(reading ? {} : { generatedAt: "2026-12-04T12:00:00Z" }),
      }),
      "accounts.openableEmail": () => ["g", "m"],
      "mail.fromSender": (input) => {
        sent.push(input as never);
        const email = (n: number, subject: string, month = "09") => ({
          accountId: "g",
          messageId: `mail${n}`,
          subject,
          receivedAt: `2026-${month}-04T09:00:00.000Z`,
        });
        return input.cursor === undefined
          ? { emails: [email(1, "Your statement")], nextCursor: "next" }
          : { emails: [email(2, "", "10")], nextCursor: null };
      },
      "accounts.openEmail": (input) => {
        sent.push(input as never);
        return { opened: true };
      },
      "review.senderNames": senderNames,
      "connections.list": ({ kind, closed, mark, search, unopened }) => {
        led.push(unopened);
        const listed = (kind === "accounts" ? connections : []).filter(
          (each) => (!mark || each.mark === mark) && each.domain.includes(search ?? ""),
        );
        return {
          counts: { accounts: connections.length, subscriptions: 0, orders: 0 },
          closed: listed.filter((each) => each.closed).length,
          more: false,
          marked: {
            change: connections.filter((each) => each.mark === "change").length,
            close: connections.filter((each) => each.mark === "close").length,
          },
          connections: listed.filter((each) => closed || !each.closed),
        };
      },
      "connections.mark": async (input) => {
        sent.push(input);
        await saving;
        return { was: held };
      },
      "connections.restoreMarks": async (input) => {
        sent.push(input);
        await saving;
        return {};
      },
      "documents.files": ({ domain, offset = 0, limit = 50 }) => {
        if (offset > 0 && failures.next-- > 0) throw new Error("unreadable");
        const from = files.filter((file) => file.domain === domain);
        const end = offset + limit;
        return { files: from.slice(offset, end), nextOffset: end < from.length ? end : null };
      },
      "connections.counts": () => ({
        companies:
          senders.length === 0 ? [] : [{ domain: "bank.example", newsletters: 4, documents: 0 }],
      }),
      "review.senders": () => ({
        total: senders.length,
        items: senders,
        nextCursor: null,
        asOf: "2026-12-04T12:00:00.000Z",
      }),
      "review.senderMessages": (input) => {
        sent.push(input as never);
        return { messageIds: ["old1", "old2"], more: false };
      },
      "cleanup.apply": (input) => {
        sent.push(input as never);
        // The second sender's list is refused.
        const refused = input.kind === "unsubscribe" && input.messageIds[0] === "n2";
        const applied = refused ? 0 : input.messageIds.length;
        return { batchId: "batch_1", applied, queued: 0, refused: 0, failed: refused ? 1 : 0 };
      },
      "connections.history": () => ({
        proofs: connections.slice(0, 1).map(({ proof }) => proof),
        summary,
      }),
      "connections.dismiss": async (input) => {
        sent.push(input);
        await saving;
        return { accountIds: ["g"] };
      },
      "connections.restore": (input) => {
        sent.push(input);
        return {};
      },
    },
    subscriptions: {
      "app.events": (_, emit) => {
        listeners.push(emit);
        return undefined;
      },
      "scan.progress": () => undefined,
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/connections"] },
  );
  render(<App workerClient={client} router={router} />);
  return router;
};

const openDetail = async (name: string) => {
  fireEvent.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog", { name });
};

describe("connections page", () => {
  // Guards: a card without its proof, a closed account that cannot be brought up, or an open button on a provider with no web page for one email.
  it("shelves each company with its proof, keeping closed accounts behind a button", async () => {
    const router = open([connection("bank.example", "g"), connection("shop.example", "m", true)]);
    await screen.findByText("Password reset");
    expect(screen.getByText("February 2026")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Account email in the last two years" }),
    ).toBeTruthy();
    expect(screen.queryByText("shop.example")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show 1 closed account" }));
    await screen.findByText("Account closed");
    expect(router.state.location.search).toMatchObject({ closed: true });
  });

  // Guards: a filter for a status nothing has, a filter or search that lists other companies, or a search that cannot be cleared.
  it("narrows the list by status and by name", async () => {
    const router = open([
      connection("bank.example", "g"),
      { ...connection("shop.example", "g"), mark: "close" },
    ]);
    await screen.findByRole("button", { name: "bank.example" });
    expect(screen.queryByRole("button", { name: /^Change address/u })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^To close/u }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "bank.example" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    await screen.findByRole("button", { name: "bank.example" });
    const search = screen.getByRole("searchbox");
    search.focus();
    fireEvent.change(search, { target: { value: "nothing" } });
    await screen.findByText("No company matches.");
    expect(document.activeElement).toBe(search);
    expect(router.state.location.search).toMatchObject({ find: "nothing" });
  });

  // Guards: a company row that is a button without a name, and opens an untitled panel, while its sender name is still being read.
  it("names a row by its domain while the sender name is being read", async () => {
    const unread = () => new Promise<never>(() => undefined);
    open([connection("bank.example", "g")], [], false, [], { next: 0 }, [], unread);
    await openDetail("bank.example");
  });

  it("opens the email behind a proof, for any account", async () => {
    const sent: Sent = [];
    open([connection("shop.example", "m")], sent);
    const dialog = await openDetail("shop.example");
    fireEvent.click(await within(dialog).findByRole("button", { name: /Open email$/u }));
    await waitFor(() => expect(sent).toMatchObject([{ accountId: "m" }]));
  });

  // Guards: a company's list cut short or out of date order, a row that opens nothing or the wrong email, or no way back.
  it("lists all of a company's emails and opens one", async () => {
    const sent: Sent = [];
    open([connection("bank.example", "g")], sent);
    const dialog = await openDetail("bank.example");
    fireEvent.click(await within(dialog).findByRole("button", { name: "All emails" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Show more" }));
    const newer = await within(dialog).findByRole("button", { name: /^\(no subject\)/u });
    const rows = within(dialog).getAllByRole("button", { name: /Open email$/u });
    expect(rows[0]).toBe(newer);
    expect(document.activeElement).toBe(newer);
    fireEvent.click(newer);
    await waitFor(() =>
      expect(sent).toMatchObject([
        { domain: "bank.example" },
        { cursor: "next" },
        { accountId: "g", messageId: "mail2" },
      ]),
    );
    expect(within(dialog).getByRole("button", { name: /^Your statement/u })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "bank.example" }));
    expect(await within(dialog).findByText("Password reset")).toBeTruthy();
  });

  // Guards: documents past the first few out of reach, a failed page with no way to ask again, or focus thrown out of the panel by "Show more".
  it("lists the first documents, then the rest, with a retry and focus on the new rows", async () => {
    const files: Files = Array.from({ length: 8 }, (_, index) => ({
      id: `doc${index}/1`,
      accountId: "g",
      domain: "bank.example",
      kind: "invoice",
      receivedAt: `2026-0${8 - index}-04T09:00:00.000Z`,
      saved: false,
      path: null,
    }));
    open([connection("bank.example", "g")], [], false, files, { next: 1 });
    const dialog = await openDetail("bank.example");
    const rows = () => within(dialog).queryAllByRole("button", { name: /^Invoice/u });
    await waitFor(() => expect(rows()).toHaveLength(5));
    fireEvent.click(within(dialog).getByRole("button", { name: "Show more" }));
    const retry = await within(dialog).findByRole("button", { name: "Try again" });
    await waitFor(() => expect(document.activeElement).toBe(retry));
    fireEvent.click(retry);
    await waitFor(() => expect(rows()).toHaveLength(8));
    expect(document.activeElement).toBe(rows()[5]);
  });

  // Guards: a move before the confirm, a number that is not what gets archived, or a list left unsaid as not left.
  it("unsubscribes and archives a company's newsletters once confirmed, naming a list it could not leave", async () => {
    const sent: Sent = [];
    open([connection("bank.example", "g")], sent, false, [], { next: 0 }, [
      sender("s:one", "n1"),
      sender("s:two", "n2"),
    ]);
    await screen.findByText("4 newsletters");
    // The list is never read without the counts, so no company jumps to the top afterwards.
    expect(led).toEqual([["bank.example"]]);
    const dialog = await openDetail("bank.example");
    const action = { name: "Unsubscribe and archive 4 emails" };
    fireEvent.click(await within(dialog).findByRole("button", action));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(sent).toEqual([]);
    const offered = within(dialog).getByRole("button", action);
    expect(document.activeElement).toBe(offered);
    fireEvent.click(offered);
    expect(within(dialog).getByRole("alert").textContent).toContain("This part can’t be undone.");
    fireEvent.click(within(dialog).getByRole("button", action));
    await within(dialog).findByText("Not unsubscribed from: bank.example.");
    expect(sent.filter((call) => "kind" in call && call.kind === "unsubscribe")).toHaveLength(2);
    expect(within(dialog).getByRole("button", { name: "Undo" })).toBeTruthy();
  });

  // Guards: mail of an account Clean up is unsure of, or of a protected sender, counted or moved.
  it("leaves an unsure account and a protected sender out of the number and the calls", async () => {
    const sent: Sent = [];
    open([connection("bank.example", "g")], sent, false, [], { next: 0 }, [
      sender("s:one", "n1"),
      sender("s:two", "n3", { accountId: "m" }),
      sender("s:read", "n4", { accountId: "m", confidence: "call", opened: 1 }),
      sender("s:safe", "n5", { accountId: "i", confidence: "protected", protectedMail: true }),
    ]);
    const dialog = await openDetail("bank.example");
    const action = { name: "Unsubscribe and archive 2 emails" };
    fireEvent.click(await within(dialog).findByRole("button", action));
    fireEvent.click(within(dialog).getByRole("button", action));
    await within(dialog).findByRole("button", { name: "Undo" });
    const calls = JSON.stringify(sent);
    expect(calls).toContain('"n1"');
    for (const left of ["n3", "n4", "n5", "s:two", "s:read", "s:safe"])
      expect(calls).not.toContain(left);
  });

  // Guards: a mark or "Not mine" without a way back, or a tab that is not kept in the address.
  it("marks and removes a company from its detail with Undo, and keeps the tab in the address", async () => {
    const sent: Sent = [];
    const router = open([connection("bank.example", "g")], sent);
    const dialog = await openDetail("bank.example");
    fireEvent.keyDown(within(dialog).getByRole("button", { name: /^Set status/u }), {
      key: "Enter",
    });
    expect(await screen.findByText(/doesn’t change/u)).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Undo/u }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent).toEqual([
      { domain: "bank.example", mark: "close" },
      { domain: "bank.example", was: [{ accountId: "g", mark: null }] },
    ]);
    toast.dismiss();
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Undo/u })).toBeNull());
    fireEvent.click(within(dialog).getByRole("button", { name: "Not mine" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Undo/u }));
    await waitFor(() => expect(sent).toHaveLength(4));
    expect(sent.slice(2)).toEqual([
      { domain: "bank.example" },
      { domain: "bank.example", accountIds: ["g"] },
    ]);
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Orders/u }), { button: 0 });
    await screen.findByText("No order found");
    expect(router.state.location.search).toMatchObject({ tab: "orders" });
  });

  const choose = async (dialog: HTMLElement, status: string) => {
    fireEvent.keyDown(within(dialog).getByRole("button", { name: /: bank\.example$/u }), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("menuitemradio", { name: status }));
  };
  const statusOf = (dialog: HTMLElement, status: string) =>
    within(dialog).findByRole("button", { name: `${status}: bank.example` });

  // Guards: a chosen status that shows only once saved, or that stays after the save failed.
  it("shows a status as soon as it is chosen, and takes it back if it is not saved", async () => {
    const save = holdSaves();
    open([connection("bank.example", "g")]);
    const dialog = await openDetail("bank.example");
    await choose(dialog, "Close");
    await statusOf(dialog, "Close");
    expect(screen.getByText("Marked to close")).toBeTruthy();
    save.refuse();
    await statusOf(dialog, "Set status");
    expect(screen.queryByText("Marked to close")).toBeNull();
    expect(await screen.findByText("I couldn’t save that")).toBeTruthy();
  });

  // Guards: the old status coming back while a list is read again before the save is done.
  it("keeps the chosen status when the list is read again before it is saved", async () => {
    holdSaves();
    open([connection("bank.example", "g")]);
    const dialog = await openDetail("bank.example");
    await choose(dialog, "Close");
    await statusOf(dialog, "Close");
    const reads = led.length;
    changeMailbox();
    await waitFor(() => expect(led.length).toBeGreaterThan(reads));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText("Marked to close")).toBeTruthy();
  });

  // Guards: a failed choice that takes a later one back with it.
  it("keeps a later status when an earlier one is not saved", async () => {
    const first = holdSaves();
    const sent: Sent = [];
    open([connection("bank.example", "g")], sent);
    const dialog = await openDetail("bank.example");
    await choose(dialog, "Close");
    await waitFor(() => expect(sent).toHaveLength(1));
    holdSaves();
    await choose(dialog, "Keep");
    await waitFor(() => expect(sent).toHaveLength(2));
    first.refuse();
    await screen.findByText("I couldn’t save that");
    await statusOf(dialog, "Keep");
    expect(screen.getByText("Marked to keep")).toBeTruthy();
  });

  // Guards: Undo showing another mark than the list will, when the accounts held different ones.
  it("shows the mark Undo brings back before it is saved, over two accounts", async () => {
    held = [
      { accountId: "g", mark: "close" },
      { accountId: "m", mark: "keep" },
    ];
    open([connection("bank.example", "g")]);
    const dialog = await openDetail("bank.example");
    await choose(dialog, "Change address");
    const undo = await screen.findByRole("button", { name: /^Undo/u });
    holdSaves();
    fireEvent.click(undo);
    await statusOf(dialog, "Close");
    expect(screen.getByText("Marked to close")).toBeTruthy();
  });

  // Guards: a company gone for good after "Not mine" failed.
  it("takes a company away at once with Not mine, and brings it back if it is not saved", async () => {
    const save = holdSaves();
    open([connection("bank.example", "g")]);
    const dialog = await openDetail("bank.example");
    fireEvent.click(within(dialog).getByRole("button", { name: "Not mine" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "bank.example" })).toBeNull());
    save.refuse();
    expect(await screen.findByRole("button", { name: "bank.example" })).toBeTruthy();
    expect(await screen.findByText("I couldn’t save that")).toBeTruthy();
  });

  // Guards: a fact of nothing shown as a line, or counts given as final while mail is still being read.
  it("says what you have with a company, only once the reading is done", async () => {
    open([connection("bank.example", "g")]);
    const done = await openDetail("bank.example");
    await waitFor(() =>
      expect(
        within(done)
          .getAllByRole("listitem")
          .map((item) => item.textContent)
          .slice(0, 4),
      ).toEqual(["Emails52", "Opened0", "Last emailFebruary 2026", "StatusSet status"]),
    );
    expect(within(done).getByText("24 newsletters, none opened")).toBeTruthy();
    expect(within(done).queryByText("Documents")).toBeNull();
    cleanup();
    open([connection("bank.example", "g")], [], true);
    const reading = await openDetail("bank.example");
    await within(reading).findByText("Password reset");
    expect(within(reading).queryByText("Emails")).toBeNull();
  });

  // Guards: a blank page while the mailbox is still being read, or once nothing was found.
  it("says it is still reading when nothing is there", async () => {
    open([], [], true);
    await screen.findByText("Accounts, subscriptions and orders appear as I find them.");
    expect(screen.queryByRole("tab")).toBeNull();
    await screen.findByText("I’m still reading your email.");
    expect(screen.queryByText("No connections yet")).toBeNull();
  });
});
