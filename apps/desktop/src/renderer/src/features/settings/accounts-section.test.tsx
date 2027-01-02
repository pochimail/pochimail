// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

type Account = OutputOf<"accounts.list">[number];
const ANN: Account = { id: "a1", provider: "gmail", displayName: "ann@example.test" };
const BOB: Account = { id: "a2", provider: "graph", displayName: "bob@example.test" };
const noCounts = {
  personal: 0,
  transactional: 0,
  notification: 0,
  newsletter: 0,
  promotion: 0,
};

const setup = (
  accounts: Account[],
  removal: OutputOf<"accounts.remove"> = { status: "removed", remoteRevoked: true },
  listFails = { times: 0 },
  unread = new Set<string>(),
  entry = "/settings",
  labelFolders: Record<string, boolean> = {},
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const remove = vi.fn(async ({ accountId }: { accountId: string }) => {
    if (removal.status === "removed")
      accounts.splice(0, accounts.length, ...accounts.filter((a) => a.id !== accountId));
    return removal;
  });
  const syncNow = vi.fn(async () => ({ results: [] }));
  const listeners: ((event: EventOf<"app.events">) => void)[] = [];
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: accounts.length > 0,
        needsReauth: [],
      }),
      "accounts.list": () => {
        if (listFails.times-- > 0) throw new Error("storage-unavailable");
        return [...accounts];
      },
      "accounts.remove": remove,
      "accounts.passwordServer": () => ({
        provider: null,
        server: { host: "mail.example.test", port: 1993 },
      }),
      "accounts.reconnect": async () => ({ status: "reconnected" as const }),
      "mailbox.types": () => noCounts,
      "scan.status": () => [],
      "sync.status": () =>
        accounts.map(({ id }) => ({
          accountId: id,
          running: false,
          last: null,
          flagsUnread: unread.has(id),
        })),
      "sync.now": syncNow,
      "settings.get": () => ({
        notifications: true,
        labelFolders: { ...labelFolders },
      }),
      "settings.update": (patch) => {
        Object.assign(labelFolders, patch.labelFolders);
      },
    },
    subscriptions: {
      "app.events": (_input, send) => {
        listeners.push(send);
        return undefined;
      },
      "scan.progress": () => undefined,
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [entry] },
  );
  render(<App workerClient={client} router={router} />);
  return {
    remove,
    syncNow,
    emit: async (event: EventOf<"app.events">) => {
      await vi.waitFor(() => expect(listeners.length).toBeGreaterThan(0));
      for (const send of listeners) send(event);
    },
  };
};

const accountsSection = async () => within(await screen.findByRole("region", { name: "Accounts" }));
const confirmRemoval = async (address: string) => {
  const section = await accountsSection();
  await userEvent.click(await section.findByRole("button", { name: `Remove…: ${address}` }));
  return within(await screen.findByRole("dialog", { name: `Remove ${address}?` }));
};

beforeAll(async () => {
  setup([ANN]);
  await screen.findByRole("region", { name: "Accounts" }, { timeout: 30_000 });
  cleanup();
}, 60_000);

describe("Settings › Accounts", () => {
  it("lists one row per account and removes only the chosen one after saying what happens (guards a removal without consent or of the wrong account)", async () => {
    const app = setup([ANN, BOB]);
    const dialog = await confirmRemoval("ann@example.test");
    expect(dialog.getByText(/Pochimail revokes its access/)).toBeTruthy();
    expect(dialog.getByText(/deletes what it kept for this account/)).toBeTruthy();
    expect(dialog.getByText(/email and saved files stay/)).toBeTruthy();
    expect(app.remove).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole("button", { name: "Remove account" }));

    await waitFor(() => expect(app.remove).toHaveBeenCalledWith({ accountId: "a1" }));
    const section = await accountsSection();
    await waitFor(() => expect(section.queryByText("ann@example.test")).toBeNull());
    expect(section.getByText("bob@example.test")).toBeTruthy();
    expect(await screen.findByText("Removed ann@example.test.")).toBeTruthy();
  });

  it("says when an account's flagged mail cannot be checked, and retries it (guards old mail held back in silence)", async () => {
    const unread = new Set(["a2"]);
    const app = setup([ANN, BOB], undefined, undefined, unread);
    const section = await accountsSection();
    const note = "Starred and flagged mail couldn’t be checked. Older mail is kept.";
    expect(await section.findAllByText(note)).toHaveLength(1);

    await userEvent.click(section.getByRole("button", { name: "Try again: bob@example.test" }));
    await waitFor(() => expect(app.syncNow).toHaveBeenCalledWith({ accountId: "a2" }));
    unread.clear();
    await app.emit({ type: "SyncChanged", accountId: "a2", running: false });

    await waitFor(() => expect(section.queryByText(note)).toBeNull());
  });

  it("says the provider may still list Pochimail when it could not be told (guards a false 'revoked')", async () => {
    setup([ANN, BOB], { status: "removed", remoteRevoked: false });
    const dialog = await confirmRemoval("ann@example.test");

    await userEvent.click(dialog.getByRole("button", { name: "Remove account" }));

    expect(await screen.findByText(/Gmail may still list Pochimail/)).toBeTruthy();
  });

  it("promises no revocation for an Outlook account, before or after (guards a false 'revoked')", async () => {
    setup([ANN, BOB]);
    const dialog = await confirmRemoval("bob@example.test");
    expect(dialog.queryByText(/revokes/)).toBeNull();
    expect(dialog.getByText(/remove its access in your Microsoft account/)).toBeTruthy();

    await userEvent.click(dialog.getByRole("button", { name: "Remove account" }));

    expect(await screen.findByText(/Microsoft may still list Pochimail/)).toBeTruthy();
  });

  it("calls a Yahoo Mail account by its name, in the row and before removing it (guards a provider shown as plain email)", async () => {
    setup([{ id: "a3", provider: "yahoo", displayName: "cy@yahoo.com" }]);
    const section = await accountsSection();
    expect(await section.findByText("Yahoo Mail · can change")).toBeTruthy();
    const dialog = await confirmRemoval("cy@yahoo.com");
    expect(dialog.getByText(/in your Yahoo Mail account/)).toBeTruthy();
  });

  it("a failed removal keeps the account and the dialog and says nothing changed (guards a row that vanishes while the data stays)", async () => {
    const app = setup([ANN, BOB], { status: "failed", reason: "storage-unavailable" });
    const section = await accountsSection();
    const dialog = await confirmRemoval("ann@example.test");

    await userEvent.click(dialog.getByRole("button", { name: "Remove account" }));

    expect(await dialog.findByText(/Nothing was changed/)).toBeTruthy();
    expect(app.remove).toHaveBeenCalledTimes(1);
    expect(section.getByText("ann@example.test")).toBeTruthy();
  });

  it("lets folders be turned on later, only on an account that was asked (guards a refusal that is final)", async () => {
    const answers = { a2: false };
    setup([ANN, BOB], undefined, undefined, undefined, undefined, answers);
    const section = await accountsSection();
    const toggle = await section.findByRole("switch", { name: "Label with folders" });
    expect(section.getAllByRole("switch")).toHaveLength(1);
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    await userEvent.click(toggle);

    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    expect(answers).toEqual({ a2: true });
  });

  it("reconnects with the account's own server, whatever its address (guards a server typed again)", async () => {
    const cy: Account = { id: "a3", provider: "imap", displayName: "cy@yahoo.com" };
    setup([cy], undefined, undefined, undefined, "/settings?reconnect=a3");
    const dialog = within(await screen.findByRole("dialog", { name: "Connect IMAP" }));
    expect(dialog.getByLabelText<HTMLInputElement>("IMAP server").value).toBe("mail.example.test");
    expect(dialog.getByLabelText<HTMLInputElement>("Port").value).toBe("1993");
  });

  it("removing the last account returns to Welcome (guards a settings screen with no account)", async () => {
    setup([ANN]);
    const dialog = await confirmRemoval("ann@example.test");

    await userEvent.click(dialog.getByRole("button", { name: "Remove account" }));

    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("region", { name: "Accounts" })).toBeNull());
  });

  it("offers Reconnect only for an account that lost access (guards a Reconnect that signs in for nothing)", async () => {
    const app = setup([ANN, BOB]);
    const section = await accountsSection();
    expect(section.queryByRole("button", { name: /Reconnect/ })).toBeNull();

    await app.emit({
      type: "NeedsReauth",
      accountId: "a2",
      provider: "Outlook",
      reason: "auth-expired",
    });

    expect(
      await section.findByRole("button", { name: "Reconnect: bob@example.test" }),
    ).toBeTruthy();
    expect(section.getAllByRole("button", { name: /Reconnect/ })).toHaveLength(1);
    expect(section.getByText("Signed out")).toBeTruthy();
  });

  it("puts Reconnect before Remove on a signed-out account (guards Remove as the first way out)", async () => {
    const app = setup([ANN, BOB]);
    const section = await accountsSection();
    await section.findByText("bob@example.test");

    await app.emit({
      type: "NeedsReauth",
      accountId: "a2",
      provider: "Outlook",
      reason: "auth-expired",
    });

    const row = (
      await section.findByRole("button", { name: "Reconnect: bob@example.test" })
    ).closest("li");
    const names = within(row as HTMLElement)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));
    expect(names).toEqual(["Reconnect: bob@example.test", "Remove…: bob@example.test"]);
  });

  it("a failed account list says so with Try again, which loads the rows (guards a blank Accounts section)", async () => {
    setup([ANN], undefined, { times: 1 });
    const section = await accountsSection();

    await userEvent.click(await section.findByRole("button", { name: "Try again" }));

    expect(await section.findByText("ann@example.test")).toBeTruthy();
    expect(section.queryByRole("alert")).toBeNull();
  });
});
