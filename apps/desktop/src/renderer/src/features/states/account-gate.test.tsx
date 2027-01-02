// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

const ACCOUNTS = [
  { id: "a1", provider: "gmail" as const, displayName: "ann@example.test" },
  { id: "a2", provider: "gmail" as const, displayName: "bob@example.test" },
];
const noCounts = {
  personal: 0,
  transactional: 0,
  notification: 0,
  newsletter: 0,
  promotion: 0,
};

const setup = (
  path: string,
  accounts = ACCOUNTS,
  lost: { accountId: string; provider: string; reason: "auth-expired" | "mail-access" }[] = [],
  sessionSignIn = false,
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const reconnect = vi.fn(async (_input: { accountId: string }) => ({
    status: "reconnected" as const,
  }));
  const listeners: ((event: EventOf<"app.events">) => void)[] = [];
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: true,
        needsReauth: lost,
        sessionSignIn,
      }),
      "accounts.list": () => accounts,
      "accounts.reconnect": reconnect,
      "mailbox.types": () => noCounts,
      "overview.get": () => ({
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
      }),
      "scan.status": () => [],
      "settings.get": () => ({
        notifications: true,
      }),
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
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return {
    reconnect,
    emit: async (event: EventOf<"app.events">) => {
      await vi.waitFor(() => expect(listeners.length).toBeGreaterThan(0));
      for (const emit of listeners) emit(event);
    },
  };
};

const lostAccess = /signed out/;

describe("the account gate", () => {
  it("replaces a screen whose only account lost access, reconnects from it and returns when reconnected (guards an app that silently shows a dead account)", async () => {
    const app = setup("/overview", ACCOUNTS.slice(0, 1));
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    await app.emit({
      type: "NeedsReauth",
      accountId: "a1",
      provider: "gmail",
      reason: "auth-expired",
    });

    // The gate, not the page's own banner on its way out, is what gets pressed.
    await screen.findByRole("heading", { level: 2, name: /once I can read/ });
    await userEvent.click(await screen.findByRole("button", { name: "Reconnect Gmail" }));
    await waitFor(() => expect(app.reconnect).toHaveBeenCalledWith({ accountId: "a1" }));
    expect(screen.getByText(lostAccess)).toBeTruthy();

    await app.emit({ type: "Reconnected", accountId: "a1" });
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    await waitFor(() => expect(screen.queryByText(lostAccess)).toBeNull());
  });

  it("keeps the screen while another account in the selection still syncs, and gates the lost one alone (guards one dead account blocking the rest)", async () => {
    const app = setup("/overview");
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    await app.emit({
      type: "NeedsReauth",
      accountId: "a1",
      provider: "gmail",
      reason: "auth-expired",
    });

    await userEvent.click(await screen.findByRole("button", { name: /Account: All accounts/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "ann@example.test" }));
    expect(await screen.findByText(lostAccess)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: /Account: ann@example.test/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "bob@example.test" }));
    await screen.findByRole("heading", { level: 1, name: "Overview" });
  });

  it("shows the gate after a reload from what the worker already knows, with no event (guards a reloaded screen that hides the Reconnect gate)", async () => {
    setup("/overview", ACCOUNTS.slice(0, 1), [
      { accountId: "a1", provider: "gmail", reason: "auth-expired" },
    ]);

    expect(await screen.findByText(lostAccess)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reconnect Gmail" })).toBeTruthy();
  });

  it("says one thing under the title, the missing mail access first (guards two stacked sentences)", async () => {
    const lost = [{ accountId: "a1", provider: "gmail", reason: "mail-access" as const }];
    setup("/overview", ACCOUNTS.slice(0, 1), lost, true);

    expect(await screen.findByText(/No email access/)).toBeTruthy();
    expect(screen.queryByText(/each time you open/)).toBeNull();
  });

  it("says there is no account on a page that needs one, with the way to connect (guards a page that loads forever)", async () => {
    setup("/documents", []);

    await screen.findByRole("heading", { level: 1, name: "Documents" });
    expect(await screen.findByText("No account connected")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: /Connect one/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect an account" })).toBeTruthy();
  });
});
