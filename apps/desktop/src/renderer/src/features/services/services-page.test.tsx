// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(cleanup);

type Groups = OutputOf<"services.overview">["groups"];

const group = (level: Groups[number]["level"], count: number, domain?: string) => ({
  level,
  count,
  samples: domain ? [{ domain, accountId: "a1", messageId: `m-${level}` }] : [],
});

type Services = OutputOf<"services.list">["services"];

const service = (domain: string, over: Partial<Services[number]> = {}): Services[number] => ({
  domain,
  accountId: "a1",
  messageId: `m-${domain}`,
  emails: 14,
  documents: {},
  years: { "2025": 14 },
  opened: 12,
  months: { "03": 14 },
  firstReceivedAt: "2017-03-01T00:00:00.000Z",
  lastReceivedAt: "2026-03-01T00:00:00.000Z",
  onceAYear: false,
  moved: false,
  pinned: false,
  ...over,
});

const open = (
  groups: Groups,
  generatedAt: string | null = "2026-12-04T12:00:00Z",
  services: Services = [],
  total = services.length,
  chosen: InputOf<"services.choose">[] = [],
) => {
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
      "services.list": ({ offset }) => ({ total, services: services.slice(offset, offset + 1) }),
      "services.choose": (input) => {
        chosen.push(input);
        return {};
      },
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
  // Guards: a wrong headline figure, an empty group that looks clickable, or a blank monogram when offline.
  it("says how many wrote and how many matter, with a link on each group that has services", async () => {
    open([
      group("sign-in", 2, "bank.example"),
      group("money", 0),
      group("paid", 1),
      group("mail", 4),
    ]);

    await screen.findByText("7 services have written to you");
    expect(screen.getByText(/^3 services would matter/)).toBeTruthy();
    const main = screen.getByRole("main");
    expect(within(main).queryAllByRole("button")).toEqual([]);
    expect(within(main).getAllByRole("link")).toHaveLength(3);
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

  // Guards: a row that leads nowhere, a list with no way back, or rows that look clickable.
  it("opens a group from its row, says why each service is there, pages and goes back", async () => {
    open([group("contracts", 2)], undefined, [
      service("energy.example", { documents: { contract: 1, invoice: 84 } }),
      service("storage.example", { emails: 3, lastReceivedAt: "2021-05-01T00:00:00.000Z" }),
    ]);

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    await screen.findByText("2 services");
    expect(screen.getByRole("heading", { level: 1, name: "Home and contracts" })).toBeTruthy();
    expect(screen.getByTitle("1 contract, 84 invoices")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await screen.findByTitle(/3 emails, quiet since 2021/);
    const main = screen.getByRole("main");
    fireEvent.click(within(main).getByRole("link", { name: "Services" }));
    await screen.findByText("2 services have written to you");
  });

  // Guards: a row that opens nothing or the wrong service, a sheet with wrong dates or counts, or no way back.
  it("opens a service from its row and closes back to the list", async () => {
    open([group("contracts", 1)], undefined, [
      service("energy.example", { documents: { contract: 1 }, onceAYear: true }),
    ]);

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    fireEvent.click(await screen.findByRole("button", { name: "energy.example" }));
    const sheet = await screen.findByRole("dialog", { name: "energy.example" });
    for (const fact of [
      "energy.example has written to you",
      "Mar 2017",
      "Mar 2026",
      "About once a year, 14 emails",
      "12 of 14",
      "1 contract",
    ])
      expect(within(sheet).getByText(fact)).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "Open in Gmail" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Home and contracts" })).toBeTruthy();
  });

  // Guards: a pin that sends the wrong choice, or an Undo that does not restore the last one.
  it("saves a pin from the sheet and takes it back with Undo", async () => {
    const chosen: InputOf<"services.choose">[] = [];
    const moved = [service("energy.example", { moved: true })];
    open([group("contracts", 1)], undefined, moved, 1, chosen);

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    fireEvent.click(await screen.findByRole("button", { name: "energy.example" }));
    const sheet = await screen.findByRole("dialog", { name: "energy.example" });
    expect(within(sheet).getByText("You moved it here")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Pin to top" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(chosen).toEqual([
        { domain: "energy.example", level: "contracts", pinned: true },
        { domain: "energy.example", level: "contracts", pinned: false },
      ]),
    );
  });

  // Guards: a blank page when the chosen account has nothing in this group.
  it("says so when a group has no service", async () => {
    open([group("money", 1)], undefined, []);

    fireEvent.click(await screen.findByRole("link", { name: /Money/ }));
    await screen.findByRole("heading", { name: "No service in this group" });
    fireEvent.click(screen.getByRole("button", { name: "Back to services" }));
    await screen.findByText("1 service has written to you");
  });
});
