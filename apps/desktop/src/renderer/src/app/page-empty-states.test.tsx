// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { App } from "./app.tsx";

afterEach(cleanup);

const ACCOUNT = { id: "a1", provider: "gmail" as const, displayName: "ann@example.test" };

const setup = (path: string) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [ACCOUNT],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "activity.list": () => ({
        entries: [],
        nextCursor: null,
        counts: { archive: 0, trash: 0, unsubscribe: 0 },
      }),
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
      "settings.get": () => ({
        notifications: true,
      }),
    },
    subscriptions: {
      "app.events": () => undefined,
      "scan.progress": () => undefined,
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return router;
};

describe("page empty states", () => {
  // Guards: the same fact said twice, Pochi in an empty state, an object from another world, or a dead end.
  it("says an empty activity once: the way out in the banner, what will appear in the body", async () => {
    const router = setup("/activity");
    const line = await screen.findByRole("heading", { level: 2, name: "Your changes show here." });
    const body = line.closest('[data-slot="empty-state"]') as HTMLElement;
    expect(body.querySelector('[data-slot="mascot"]')).toBeNull();
    expect(body.querySelector('[data-slot="object-icon"]')?.getAttribute("data-u")).toBe(
      "activity",
    );
    expect(within(body).queryByRole("button")).toBeNull();
    expect(screen.getByText("Nothing yet")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Go to Overview" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/overview"));
  });
});
