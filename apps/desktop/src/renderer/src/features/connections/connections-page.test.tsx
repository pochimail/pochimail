// @vitest-environment jsdom

import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  toast.dismiss();
  cleanup();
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

const open = (connections: Connections, sent: Sent = [], reading = false) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [
        { id: "g", provider: "google" as const, displayName: "a@example.test" },
        { id: "m", provider: "microsoft" as const, displayName: "b@example.test" },
      ],
      "scan.status": () =>
        reading ? [{ accountId: "g", jobId: "job", status: "running" as const, processed: 0 }] : [],
      "digest.get": () => ({
        ready: true,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        ...(reading ? {} : { generatedAt: "2026-12-04T12:00:00Z" }),
      }),
      "review.senderNames": () => ({ status: "ok" as const, names: [] }),
      "connections.list": ({ kind, closed, mark, search }) => {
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
      "connections.mark": (input) => {
        sent.push(input);
        return { was: [{ accountId: "g", mark: null }] };
      },
      "connections.restoreMarks": (input) => {
        sent.push(input);
        return {};
      },
      "connections.history": () => ({
        proofs: connections.slice(0, 1).map(({ proof }) => proof),
        summary,
      }),
      "connections.dismiss": (input) => {
        sent.push(input);
        return { accountIds: ["g"] };
      },
      "connections.restore": (input) => {
        sent.push(input);
        return {};
      },
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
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

  it("opens the email only for Gmail", async () => {
    open([connection("shop.example", "m")]);
    const dialog = await openDetail("shop.example");
    await within(dialog).findByText("Password reset");
    expect(within(dialog).queryByRole("button", { name: /email in Gmail$/u })).toBeNull();
    cleanup();
    open([connection("bank.example", "g")]);
    const gmail = await openDetail("bank.example");
    expect(await within(gmail).findByRole("button", { name: /email in Gmail$/u })).toBeTruthy();
  });

  // Guards: a mark or "Not mine" without a way back, or a tab that is not kept in the address.
  it("marks and removes a company from its detail with Undo, and keeps the tab in the address", async () => {
    const sent: Sent = [];
    const router = open([connection("bank.example", "g")], sent);
    const dialog = await openDetail("bank.example");
    fireEvent.keyDown(within(dialog).getByRole("button", { name: /^Set status/u }), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Close" }));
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
      ).toEqual(["Emails52", "Opened0", "Last emailFebruary 2026", "Newsletters never opened24"]),
    );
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
    await screen.findByText("No connections yet");
    expect(screen.queryByRole("tab")).toBeNull();
    await screen.findByText("I’m still reading your email.");
  });
});
