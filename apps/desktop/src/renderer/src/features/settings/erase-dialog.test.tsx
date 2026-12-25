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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async (removal: OutputOf<"accounts.remove">) => {
  const calls: string[] = [];
  const accounts: OutputOf<"accounts.list"> = [
    { id: "a1", provider: "google", displayName: "ann@example.test" },
    { id: "a2", provider: "google", displayName: "bob@example.test" },
  ];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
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
