// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(cleanup);

const line = (emails: number, senders: number, unsubscribable = senders) => ({
  emails,
  senders,
  sizeBytes: emails * 20_000,
  unsubscribable,
});
const SURE = {
  notification: [52, 6, 6],
  newsletter: [33, 9, 7],
  promotion: [28, 11, 11],
} as const;

function setup() {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () => [{ id: "a1", provider: "google" as const, displayName: "Account" }],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 52,
        newsletter: 33,
        promotion: 28,
      }),
      "mailbox.unclassified": () => 0,
      "scan.status": () => [],
      "review.section": ({ type }: InputOf<"review.section">) => {
        const [emails, senders, unsubscribable] = SURE[type as keyof typeof SURE];
        return {
          sure: line(emails, senders, unsubscribable),
          call: line(type === "newsletter" ? 31 : 0, 4),
          kept: line(0, 0),
          protected: line(46, 2),
        };
      },
      "documents.kinds": () => ({
        kinds: [{ kind: "invoice" as const, count: 12, saved: 2, destination: null }],
        fallback: null,
        folders: { default: null, kinds: {} },
        unread: 0,
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/cleanup"] },
  );
  render(<App workerClient={client} router={router} />);
  return router;
}

describe("Clean up page", () => {
  // Guards: a move that opens another kind than the one it names, or moves out of order
  it("lists one move per kind, biggest first, each opening its own section", async () => {
    const router = setup();
    const moves = await screen.findByRole("region", { name: "Three moves, biggest first" });
    const links = within(moves).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Review 6 senders",
      "Review 9 senders",
      "Review 11 senders",
      "Open in Documents",
      "Start",
    ]);
    expect(screen.getByText("Three moves clear 113 emails. The rest stays.")).toBeTruthy();
    expect(screen.getByText("Archive 52 alert emails")).toBeTruthy();
    expect(screen.getByText("Leave 7 newsletters you never open")).toBeTruthy();
    expect(screen.getByText("Save 10 documents only in your email")).toBeTruthy();

    await userEvent.click(screen.getByRole("link", { name: "Review 9 senders" }));
    expect(router.state.location.pathname).toBe("/type/newsletter");
  });
});
