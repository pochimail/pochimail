// @vitest-environment jsdom
import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

// Sonner drags toasts with pointer capture, which jsdom lacks.
Element.prototype.setPointerCapture ??= () => undefined;

afterEach(() => {
  toast.dismiss();
  cleanup();
  window.localStorage.clear();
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
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => state.accounts,
      "mailbox.types": () => ({ ...zero, newsletter: 40, promotion: 20 }),
      "mailbox.unclassified": () => 1,
      "mailbox.topics": () => [],
      "mailbox.arrivals": ({ windows }) => {
        state.asked.push(windows);
        return arrivals.filter((found) => windows.some((w) => w.accountId === found.accountId));
      },
      "scan.status": () => state.jobs,
      "overview.get": () => ({
        scanned: 60,
        toReview: 0,
        waiting: 0,
        deadlines: 0,
        important: 0,
        oldestWaitingDays: 0,
        cleanable: [],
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
      "activity.started": () => ({ started: true }),
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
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

/** a1 finished a check that began at 1,000 before; a2 has never finished one. */
const seedPreviousCheck = () =>
  window.localStorage.setItem(
    "pochimail.whatsNew",
    JSON.stringify({ a1: { since: null, startedAt: 1_000, opened: [] } }),
  );

const sidebar = async () =>
  within(await screen.findByRole("navigation", { name: "Main navigation" }));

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
    expect(await nav.findByText("+4")).toBeTruthy();
    expect(nav.getByText("+2")).toBeTruthy();
    expect(state.asked.at(-1)).toEqual([{ accountId: "a1", since: 1_000 }]);

    await userEvent.click(await screen.findByRole("button", { name: "See what’s new" }));
    expect(screen.getByText("Check done: 7 new emails")).toBeTruthy();
    expect(await screen.findByText("Done. 7 emails came in since your last check.")).toBeTruthy();
    const ledger = within(screen.getByRole("region", { name: "New since your last check" }));
    expect(ledger.getAllByRole("listitem")).toHaveLength(3);
    expect(document.querySelectorAll('[data-slot="scan-progress"]').length).toBeLessThanOrEqual(1);

    await userEvent.click(nav.getByRole("link", { name: /Newsletters/ }));
    await waitFor(() => expect(nav.queryByText("+4")).toBeNull());
    expect(nav.getByText("+2")).toBeTruthy();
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
    expect(await screen.findByText("5 are from people.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "See the 1 new in Newsletters" })).toBeTruthy();

    const nav = await sidebar();
    await userEvent.click(nav.getByRole("link", { name: "Activity" }));
    await userEvent.click(nav.getByRole("link", { name: "Overview" }));
    expect(await screen.findByText("Done. 1 email came in since your last check.")).toBeTruthy();
    expect(screen.queryByText(/from people/u)).toBeNull();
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
