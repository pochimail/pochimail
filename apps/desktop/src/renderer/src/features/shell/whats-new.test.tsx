// @vitest-environment jsdom

import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

Element.prototype.setPointerCapture ??= () => undefined;

afterEach(() => {
  toast.dismiss();
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

type Counts = OutputOf<"mailbox.types">;
const zero: Counts = {
  personal: 0,
  transactional: 0,
  notification: 0,
  newsletter: 0,
  promotion: 0,
};

const setup = (path: string, arrivals: OutputOf<"mailbox.arrivals">) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const state = {
    jobs: [] as OutputOf<"scan.status">,
    unclassified: 1,
    accounts: [
      { id: "a1", provider: "google" as const, displayName: "one@example.test" },
      { id: "a2", provider: "google" as const, displayName: "two@example.test" },
    ],
    appEvents: [] as ((event: EventOf<"app.events">) => void)[],
    asked: [] as InputOf<"mailbox.arrivals">["windows"][],
    emitters: new Map<string, ((event: EventOf<"scan.progress">) => void)[]>(),
    progress: async (event: EventOf<"scan.progress">) => {
      await waitFor(() => expect(state.emitters.has(event.accountId)).toBe(true), {
        timeout: 5000,
      });
      for (const emit of state.emitters.get(event.accountId) ?? []) emit(event);
    },
  };
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => state.accounts,
      "mailbox.types": () => ({ ...zero, newsletter: 40, promotion: 20 }),
      "mailbox.unclassified": () => state.unclassified,
      "mailbox.topics": () => [],
      "mailbox.arrivals": ({ windows }) => {
        state.asked.push(windows);
        return arrivals.filter((found) => windows.some((w) => w.accountId === found.accountId));
      },
      "scan.status": () => state.jobs,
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
        scanned: 60,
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
      "overview.mailbox": () => ({ months: [], types: [], accounts: [] }),
      "connections.list": () => ({
        counts: { accounts: 0, subscriptions: 0, orders: 0 },
        closed: 0,
        more: false,
        marked: { change: 0, close: 0 },
        connections: [],
        next: null,
      }),
      "activity.started": () => ({ started: true }),
      "settings.get": () => ({
        notifications: true,
      }),
    },
    subscriptions: {
      "app.events": (_input, emit) => {
        state.appEvents.push(emit);
        return undefined;
      },
      "scan.progress": ({ accountId }, emit) => {
        state.emitters.set(accountId, [...(state.emitters.get(accountId) ?? []), emit]);
        return undefined;
      },
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} setWindowTheme={async () => undefined} />);
  return state;
};

const seedPreviousCheck = () =>
  window.localStorage.setItem(
    "pochimail.whatsNew",
    JSON.stringify({ a1: { since: null, startedAt: 1_000, opened: [] } }),
  );

const sidebar = async () =>
  within(await screen.findByRole("navigation", { name: "Main navigation" }));

const readAloud = (element: HTMLElement) => {
  const copy = element.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent;
};

describe("what is new after a check", () => {
  // Guards: a check that ends without saying what came in, totals that disagree, or mail from the previous check's run missed.
  it("counts from the previous check's start, marks sections, toasts off Overview and agrees everywhere", async () => {
    seedPreviousCheck();
    const state = setup("/activity", [
      { accountId: "a1", types: { ...zero, newsletter: 4, promotion: 2 }, unclassified: 1 },
    ]);
    await state.progress({
      accountId: "a2",
      phase: "done",
      processed: 9,
      total: 9,
      startedAt: 6_000,
    });
    await state.progress({
      accountId: "a1",
      phase: "done",
      processed: 7,
      total: 7,
      startedAt: 5_000,
    });

    const nav = await sidebar();
    expect(await nav.findByText("+6")).toBeTruthy();
    expect(state.asked.at(-1)).toEqual([{ accountId: "a1", since: 1_000 }]);

    await userEvent.click(await screen.findByRole("button", { name: "See what’s new" }));
    expect(await screen.findByText("Check done: 7 new emails")).toBeTruthy();
    const glance = within(await screen.findByRole("list", { name: "At a glance" }));
    expect(readAloud(glance.getByRole("link", { name: /new since your last check/ }))).toBe(
      "7new since your last check",
    );
    const ledger = within(await screen.findByRole("region", { name: "Your mailbox" }));
    expect((await ledger.findAllByText(/^\+\d+$/)).map((badge) => badge.textContent)).toEqual([
      "+4",
      "+2",
    ]);
    expect(document.querySelectorAll('[data-slot="scan-progress"]').length).toBeLessThanOrEqual(1);

    await userEvent.click(nav.getByRole("link", { name: /^Clean up/ }));
    await waitFor(() => expect(nav.queryByText("+6")).toBeNull());
  });

  // Guards: a later check without glasses or hop, or one that hops, counts or moves under reduced motion.
  it.each([false, true])("shows a later check on Pochi (reduced motion: %s)", async (reduced) => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: reduced && query === "(prefers-reduced-motion: reduce)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    seedPreviousCheck();
    const state = setup("/overview", [
      { accountId: "a1", types: { ...zero, newsletter: 4 }, unclassified: 0 },
    ]);
    state.unclassified = 0;
    state.jobs = [{ jobId: "j1", accountId: "a1", status: "running", processed: 3 }];
    const pochi = () =>
      document.querySelector('[data-slot="masthead"] [data-slot="pochi-presence"]');
    await waitFor(() => expect(pochi()?.getAttribute("data-state")).toBe("thinking"));

    state.jobs = [];
    await state.progress({
      accountId: "a1",
      phase: "done",
      processed: 6,
      total: 6,
      startedAt: 5_000,
    });
    await waitFor(() => expect(pochi()?.getAttribute("data-state")).toBe("celebrate"));
    expect(pochi()?.querySelector(".animate-presence-hop") === null).toBe(reduced);
    const fresh = await screen.findByRole("link", { name: /new since your last check/ });
    expect(fresh.textContent).toMatch(/^4/);
    const ledger = within(await screen.findByRole("region", { name: "Your mailbox" }));
    expect((await ledger.findByText("+4")).className).not.toContain("animate-");
  });

  // Guards: new people mail pointed out forever because it has no section to open, or a next step to a list that is gone (ADR 0021).
  it("points to the busiest section, never Personal, and stops pointing out people mail once the Overview is left", async () => {
    seedPreviousCheck();
    const state = setup("/overview", [
      { accountId: "a1", types: { ...zero, personal: 5, newsletter: 1 }, unclassified: 0 },
    ]);
    await state.progress({
      accountId: "a1",
      phase: "done",
      processed: 6,
      total: 6,
      startedAt: 5_000,
    });
    const fresh = await screen.findByRole("link", { name: /new since your last check/ });
    expect(readAloud(fresh)).toBe("6new since your last check");
    expect(fresh.getAttribute("href")).toBe("/overview?move=newsletter");

    const nav = await sidebar();
    await userEvent.click(nav.getByRole("link", { name: "Activity" }));
    await userEvent.click(nav.getByRole("link", { name: "Overview" }));
    expect(readAloud(await screen.findByRole("link", { name: /new since your last check/ }))).toBe(
      "1new since your last check",
    );
  });

  // Guards: a first scan, or a check with nothing new, announcing "Done. 0 emails" or a toast.
  it("says nothing after a first scan or when nothing came in", async () => {
    seedPreviousCheck();
    const state = setup("/activity", [{ accountId: "a1", types: zero, unclassified: 2 }]);
    await state.progress({
      accountId: "a2",
      phase: "done",
      processed: 9,
      total: 9,
      startedAt: 6_000,
    });
    await state.progress({
      accountId: "a1",
      phase: "done",
      processed: 3,
      total: 3,
      startedAt: 5_000,
    });
    await waitFor(() => expect(state.asked).toHaveLength(1));
    const nav = await sidebar();
    expect(nav.queryByText(/^\+/)).toBeNull();
    expect(screen.queryByRole("button", { name: "See what’s new" })).toBeNull();
  });

  // Guards: removing an account that finished a check this session sending the shell into a render loop.
  it("forgets a removed account that finished a check, and the shell stays up", async () => {
    seedPreviousCheck();
    const state = setup("/activity", [
      { accountId: "a1", types: { ...zero, newsletter: 4 }, unclassified: 0 },
    ]);
    await state.progress({
      accountId: "a1",
      phase: "done",
      processed: 4,
      total: 4,
      startedAt: 5_000,
    });
    const nav = await sidebar();
    expect(await nav.findByText("+4")).toBeTruthy();

    state.accounts = state.accounts.filter((account) => account.id !== "a1");
    for (const emit of state.appEvents) emit({ type: "AccountRemoved", accountId: "a1" });
    await waitFor(() => expect(nav.queryByText("+4")).toBeNull());
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem("pochimail.whatsNew") ?? "{}")).toEqual({}),
    );
    expect(screen.getByRole("heading", { level: 1, name: "Activity" })).toBeTruthy();
  });
});
