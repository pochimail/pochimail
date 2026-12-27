// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(cleanup);

type Groups = OutputOf<"services.overview">["groups"];

const group = (level: Groups[number]["level"], count: number, domain?: string) => ({
  level,
  count,
  samples: domain ? [{ domain, accountId: "a1", messageId: `m-${level}` }] : [],
});

const open = (groups: Groups, generatedAt: string | null = "2026-12-04T12:00:00Z") => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "a@example.test" },
      ],
      "scan.status": () =>
        generatedAt === null
          ? [{ accountId: "a1", jobId: "job-a1", status: "running" as const, processed: 0 }]
          : [],
      "digest.get": () => ({
        ready: true,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        ...(generatedAt === null ? {} : { generatedAt }),
      }),
      "review.senderNames": () => ({ status: "offline" as const }),
      "services.overview": () => ({ groups }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/services"] },
  );
  render(<App workerClient={client} router={router} />);
};

describe("services overview", () => {
  // Guards: a wrong headline figure, a row that looks clickable, or a blank monogram when offline.
  it("says how many wrote and how many matter, with a row per level and nothing to click", async () => {
    open([group("sign-in", 2, "bank.example"), group("paid", 1), group("mail", 4)]);

    await screen.findByText("7 services have written to you");
    expect(screen.getByText(/^3 services would matter/)).toBeTruthy();
    const main = screen.getByRole("main");
    expect(within(main).queryAllByRole("button")).toEqual([]);
    expect(within(main).queryAllByRole("link")).toEqual([]);
    expect(within(main).getByTitle("bank.example").textContent).toBe("BA");
  });

  // Guards: an empty state, or nothing under the masthead, while the first read is still going.
  it("keeps the rows and says it is still reading", async () => {
    open([group("sign-in", 0)], null);

    await screen.findByText("I’m still reading your mailbox");
    expect(screen.getByRole("heading", { level: 2, name: "Sign-in" })).toBeTruthy();
    expect(screen.queryByText("No service has written to you yet")).toBeNull();
  });

  // Guards: a blank page when no service has written.
  it("says so when there is no service", async () => {
    open([group("sign-in", 0)]);

    await screen.findByRole("heading", { name: "No service has written to you yet" });
    expect(screen.getByRole("button", { name: "Back to overview" })).toBeTruthy();
  });
});
