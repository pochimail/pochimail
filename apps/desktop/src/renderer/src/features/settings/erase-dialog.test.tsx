// @vitest-environment jsdom
// Guards: local data erased without the confirmed step, before access is revoked, or without saying how to remove access that could not be revoked.

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async (
  removal: OutputOf<"accounts.remove"> | Promise<never>,
  damaged = false,
  second: "gmail" | "graph" = "gmail",
) => {
  const calls: string[] = [];
  const accounts: OutputOf<"accounts.list"> = damaged
    ? []
    : [
        { id: "a1", provider: "gmail", displayName: "ann@example.test" },
        { id: "a2", provider: second, displayName: "bob@example.test" },
      ];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "storage.state": () => ({ damaged }),
      "accounts.list": () => [...accounts],
      "accounts.remove": async ({ accountId }) => {
        calls.push(`remove ${accountId}`);
        return removal;
      },
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/settings"] },
  );
  const eraseEverything = vi.fn(async () => void calls.push("erase"));
  vi.stubGlobal("pochimail", { eraseEverything, onOpenScreen: () => () => {} });
  render(<App workerClient={client} router={router} />);
  const user = userEvent.setup();
  const open = async () => {
    await user.click(await screen.findByRole("button", { name: "Erase everything…" }));
    return within(await screen.findByRole("dialog"));
  };
  return { calls, user, open };
};

it("does nothing when cancelled", async () => {
  const { calls, user, open } = await setup({ status: "removed", remoteRevoked: true });
  const dialog = await open();

  await user.click(dialog.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(calls).toEqual([]);
});

it("removes every account, then erases", async () => {
  const { calls, user, open } = await setup({ status: "removed", remoteRevoked: true });
  const dialog = await open();

  await user.click(dialog.getByRole("button", { name: "Erase everything" }));

  await waitFor(() => expect(calls).toEqual(["remove a1", "remove a2", "erase"]));
});

it.each<OutputOf<"accounts.remove">>([
  { status: "removed", remoteRevoked: false },
  { status: "failed", reason: "storage-unavailable" },
])("waits for Finish when access is not revoked ($status)", async (removal) => {
  const { calls, user, open } = await setup(removal);
  const dialog = await open();

  await user.click(dialog.getByRole("button", { name: "Erase everything" }));

  const finish = await dialog.findByRole("button", { name: "Finish erasing" });
  expect(dialog.getByText(/ann@example\.test and bob@example\.test/)).toBeDefined();
  expect(calls).not.toContain("erase");
  await user.keyboard("{Escape}");
  await user.click(finish);
  await waitFor(() => expect(calls.at(-1)).toBe("erase"));
});

// Guards: an erase that promises to revoke Outlook access, which Microsoft does not allow, or sends Outlook to Google.
it("says where to remove Outlook access, and lists only Google accounts as not revoked", async () => {
  const removal = { status: "removed", remoteRevoked: false } as const;
  const { user, open } = await setup(removal, false, "graph");
  const dialog = await open();
  expect(await dialog.findByText(/Outlook access in your Microsoft account/)).toBeDefined();
  expect(dialog.queryByText(/revokes/)).toBeNull();

  await user.click(dialog.getByRole("button", { name: "Erase everything" }));

  await dialog.findByRole("button", { name: "Finish erasing" });
  expect(dialog.getByText(/ann@example\.test/)).toBeDefined();
  expect(dialog.queryByText(/bob@example\.test/)).toBeNull();
});

// Guards: a damaged database passing for a new install, or erased without the person confirming.
it("shows only the way out of a damaged database, and erases on confirmation alone", async () => {
  const { calls, user, open } = await setup({ status: "removed", remoteRevoked: true }, true);
  expect(await screen.findByText("I can’t read my database")).toBeDefined();
  expect(screen.queryByRole("navigation")).toBeNull();
  const dialog = await open();
  expect(dialog.getByText(/I can’t sign you out first/u)).toBeDefined();
  expect(calls).toEqual([]);

  await user.click(dialog.getByRole("button", { name: "Erase everything" }));

  await waitFor(() => expect(calls).toEqual(["erase"]));
});

// Guards: a dialog dismissed halfway through erasing, with accounts already being removed.
it("stays open on Escape while removing accounts", async () => {
  const { calls, user, open } = await setup(new Promise<never>(() => {}));
  const dialog = await open();

  await user.click(dialog.getByRole("button", { name: "Erase everything" }));
  await waitFor(() => expect(calls).toEqual(["remove a1"]));
  await user.keyboard("{Escape}");

  expect(screen.getByRole("dialog")).toBeDefined();
});

// Guards: a dialog dismissed before the person saw what is left to remove by hand.
it("stays open on Escape, with no Cancel, while only finishing is left", async () => {
  const { user, open } = await setup({ status: "removed", remoteRevoked: false });
  const dialog = await open();

  await user.click(dialog.getByRole("button", { name: "Erase everything" }));
  await dialog.findByRole("button", { name: "Finish erasing" });
  await user.keyboard("{Escape}");

  expect(screen.getByRole("dialog")).toBeDefined();
  expect(dialog.queryByRole("button", { name: "Cancel" })).toBeNull();
});
