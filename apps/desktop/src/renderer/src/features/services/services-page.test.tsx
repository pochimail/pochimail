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

// Toasts live in a global store, so one test's Undo would be counted by the next.
afterEach(() => {
  toast.dismiss();
  cleanup();
});

type Groups = OutputOf<"services.overview">["groups"];

const group = (level: Groups[number]["level"], count: number, domain?: string) => ({
  level,
  count,
  samples: domain ? [{ domain, accountId: "a1", messageId: `m-${level}` }] : [],
});

type Sent = (InputOf<"services.choose"> | InputOf<"services.restore">)[];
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
  status: null,
  ...over,
});

// What the nth choice replaced.
const wasOf = (n: number) => [{ accountId: `a${n}`, pinned: false }];

const openService = async (domain: string) => {
  fireEvent.click(await screen.findByRole("button", { name: domain }));
  return screen.findByRole("dialog", { name: domain });
};

const open = (
  groups: Groups,
  generatedAt: string | null = "2026-12-04T12:00:00Z",
  services: Services = [],
  total = services.length,
  sent: Sent = [],
  listed: string[] = [],
  named: Record<string, string> = {},
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "a@example.test" },
        { id: "a2", provider: "google" as const, displayName: "b@example.test" },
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
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.flatMap((messageId) => {
          const name = named[messageId];
          return name === undefined ? [] : [{ messageId, name }];
        }),
      }),
      "services.overview": () => ({ groups }),
      "services.list": ({ show, offset }) => {
        listed.push(show);
        return { total, services: services.slice(offset, offset + 1) };
      },
      "services.choose": (input) => {
        sent.push(input);
        return { was: wasOf(sent.length) };
      },
      "services.restore": (input) => {
        sent.push(input);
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
  return router;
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
    const energy = service("energy.example", { documents: { contract: 1 }, onceAYear: true });
    open([group("contracts", 1)], undefined, [energy], 1, [], [], {
      [energy.messageId]: "Example Energy",
    });

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    const sheet = await openService("Example Energy");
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

  // Guards: an Undo that runs under the account chosen later, or rewrites more than the choice replaced.
  it("takes a pin back as it was, after the account was switched", async () => {
    const sent: Sent = [];
    const moved = [service("energy.example", { moved: true })];
    const router = open([group("contracts", 1)], undefined, moved, 1, sent);
    await router.navigate({ to: "/services", search: { account: "a1" } });

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    const sheet = await openService("energy.example");
    expect(within(sheet).getByText("You moved it here")).toBeTruthy();
    expect(within(sheet).queryByText(/has written to you/)).toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "Pin to top" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const undo = await screen.findByRole("button", { name: "Undo" });
    await router.navigate({ to: "/services", search: { level: "contracts", account: "a2" } });
    fireEvent.click(undo);

    await waitFor(() =>
      expect(sent).toEqual([
        { accountId: "a1", domain: "energy.example", pinned: true },
        { domain: "energy.example", was: wasOf(1) },
      ]),
    );
  });

  // Guards: a second quick choice, or leaving the list, that loses the first one's Undo.
  it("offers an Undo for each of two quick choices, even after leaving the list", async () => {
    const sent: Sent = [];
    const services = [service("energy.example"), service("water.example")];
    const router = open([group("contracts", 2)], undefined, services, 2, sent);

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    await screen.findByRole("button", { name: "energy.example" });
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    for (const domain of ["energy.example", "water.example"])
      fireEvent.click(
        within(await openService(domain)).getByRole("button", { name: "Pin to top" }),
      );
    await router.navigate({ to: "/services" });
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(2));
    for (const undo of screen.getAllByRole("button", { name: "Undo" })) fireEvent.click(undo);

    await waitFor(() =>
      expect(sent.slice(2)).toEqual(
        expect.arrayContaining([
          { domain: "energy.example", was: wasOf(1) },
          { domain: "water.example", was: wasOf(2) },
        ]),
      ),
    );
  });

  // Guards: a row status that opens the sheet or is not saved, or a filter the list or the URL ignores.
  it("sets a status from the row and filters the list", async () => {
    const sent: Sent = [];
    const listed: string[] = [];
    const services = [service("energy.example")];
    const router = open([group("contracts", 1)], undefined, services, 1, sent, listed);

    fireEvent.click(await screen.findByRole("link", { name: /Home and contracts/ }));
    fireEvent.keyDown(await screen.findByRole("button", { name: "Set status: energy.example" }), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Change address" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await screen.findByText("Status: Change address");
    fireEvent.click(screen.getByRole("radio", { name: "Close" }));

    await waitFor(() => expect(listed).toContain("close"));
    expect(router.state.location.search).toMatchObject({ level: "contracts", status: "close" });
    expect(sent).toEqual([{ domain: "energy.example", status: "change" }]);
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
