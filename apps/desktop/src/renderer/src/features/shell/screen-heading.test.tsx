// @vitest-environment jsdom
// Guards: screen titles that drift from the one token hierarchy, sit at a different top inset, or show a
// raw category id instead of the translated label used by the sidebar.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

const open = async (path: string) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "a@example.test" },
      ],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "overview.mailbox": () => ({ months: [], types: [], accounts: [] }),
      "review.section": () => {
        const none = {
          senders: 0,
          emails: 0,
          sizeBytes: null,
          unsubscribable: 0,
          archivableSenders: 0,
          archivableEmails: 0,
          archivableBytes: null,
        };
        return { sure: none, call: none, kept: none, protected: none };
      },
      "overview.get": () => ({
        scanned: 40,
        toReview: 0,
        waiting: 1,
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
      "connections.list": () => ({
        counts: { accounts: 0, subscriptions: 0, orders: 0 },
        closed: 0,
        more: false,
        marked: { change: 0, close: 0 },
        connections: [],
      }),
      "settings.get": () => ({
        notifications: true,
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
};

describe("screen titles", () => {
  // Guards: a v5 title losing its masthead, or the masthead not opening the page.
  it.each([
    ["/overview", "Overview"],
    ["/cleanup", "Clean up"],
    ["/documents", "Documents"],
    ["/connections", "Connections"],
    ["/activity", "Activity"],
    ["/settings", "Settings"],
  ])("titles %s in the masthead that opens the page", async (path, title) => {
    await open(path);
    const heading = await screen.findByRole("heading", { level: 1, name: title });
    const masthead = heading.closest('[data-slot="masthead"]');
    expect(masthead).not.toBeNull();
    expect(heading.closest("main")?.firstElementChild).toBe(masthead);
    expect(heading.className).toContain("text-title");
  });

  it.each([
    ["/type/notification", "Alert emails"],
    ["/type/newsletter", "Newsletters"],
  ])("titles the panel of %s with the translated kind", async (path, title) => {
    await open(path);
    expect(await screen.findByRole("dialog", { name: title })).toBeTruthy();
  });

  it.each([
    ["/overview", "Your mailbox"],
    ["/settings", "Appearance"],
  ])("uses the token section title on %s", async (path, section) => {
    await open(path);
    const heading = await screen.findByRole("heading", { level: 2, name: section });
    expect(heading.className).toContain("text-section");
    expect(heading.className).toContain("font-semibold");
  });
});
