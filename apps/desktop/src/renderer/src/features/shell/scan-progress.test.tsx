// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(cleanup);

type Job = OutputOf<"scan.status">[number];
const activeJob: Job = { accountId: "a1", jobId: "j1", status: "running", processed: 0 };
const zero = {
  personal: 0,
  transactional: 0,
  notification: 0,
  newsletter: 0,
  promotion: 0,
};
const indicator = () => screen.queryByRole("progressbar", { name: "Reading" });

const setup = (jobs: Job[] = [activeJob], path = "/overview") => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const state = {
    jobs: [...jobs],
    stopped: 0,
    emitters: new Map<string, ((event: EventOf<"scan.progress">) => void)[]>(),
    // Every screen that listens gets the event (the AI model section listens too).
    listeners: [] as ((event: EventOf<"app.events">) => void)[],
    appEvents: (event: EventOf<"app.events">) => {
      for (const send of state.listeners) send(event);
    },
    progress: async (event: EventOf<"scan.progress">) => {
      await waitFor(() => expect(state.emitters.get(event.accountId)?.length).toBeGreaterThan(0));
      for (const emit of state.emitters.get(event.accountId) ?? []) emit(event);
    },
  };
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "device.name": () => "device" as const,
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "a@example.test" },
      ],
      "mailbox.types": () => zero,
      "scan.status": ({ accountIds }) =>
        state.jobs.filter((job) => accountIds.includes(job.accountId)),
      "overview.get": () => ({
        scanned: 0,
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
      "scan.progress": ({ accountId }, emit) => {
        state.emitters.set(accountId, [...(state.emitters.get(accountId) ?? []), emit]);
        return () => {
          state.stopped++;
        };
      },
      "app.events": (_input, emit) => {
        state.listeners.push(emit);
        return undefined;
      },
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return state;
};

const line = () => document.querySelector('[data-slot="scan-status-line"]');

describe("scan progress bar", () => {
  it("is the one bar on screen, in the sidebar's status line, across navigation, and clears when the scan completes (guards a second bar or a stuck one)", async () => {
    // Guards: a second scan bar (title bar or page header) next to the status line's, a per-page bar, or one that stays after the scan completes.
    const user = userEvent.setup();
    const state = setup();
    const bar = await screen.findByRole("progressbar", { name: "Reading" });
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(line()?.contains(bar)).toBe(true);
    const nav = await screen.findByRole("navigation", { name: "Main navigation" });

    await user.click(within(nav).getByRole("link", { name: "Settings" }));
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Reading" })).toBe(bar);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);

    await state.progress({ accountId: "a1", phase: "classifying", processed: 25, total: 100 });
    await waitFor(() =>
      expect(
        screen.getByRole("progressbar", { name: "Reading" }).getAttribute("aria-valuenow"),
      ).toBe("25"),
    );

    state.jobs = [];
    await state.progress({ accountId: "a1", phase: "done", processed: 100, total: 100 });
    await waitFor(() => expect(indicator()).toBeNull());
  });

  it("clears on failure and cancellation reported by the worker (guards a bar left over after the scan stopped)", async () => {
    // Guards: a bar left on screen when the worker reports failure or cancellation.
    const state = setup([activeJob], "/settings");
    expect(await screen.findByRole("progressbar", { name: "Reading" })).toBeTruthy();

    state.jobs = [];
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "offline" });
    await waitFor(() => expect(indicator()).toBeNull());

    state.jobs = [activeJob];
    await state.progress({ accountId: "a1", phase: "classifying", processed: 5, total: 100 });
    expect(await screen.findByRole("progressbar", { name: "Reading" })).toBeTruthy();

    state.jobs = [];
    state.appEvents({ type: "ScanCancelled", accountId: "a1", jobId: "j1" });
    await waitFor(() => expect(indicator()).toBeNull());
  });

  // Guards: a paused scan drawn as a running one, or named with other words than the status line.
  it("draws a paused scan as a still line named Paused, like the status line says", async () => {
    setup([{ ...activeJob, status: "paused" }]);
    const bar = await screen.findByRole("progressbar", { name: "Paused" });
    expect(bar.closest('[data-slot="scan-progress-paused"]')).not.toBeNull();
    expect(line()?.contains(bar)).toBe(true);
    expect(line()?.textContent).toContain("Paused");
  });

  // Guards: a scan whose total no provider reports drawn as an empty bar or announced as 0%.
  it("is indeterminate while the total is unknown and determinate once it is known", async () => {
    const state = setup();
    const bar = await screen.findByRole("progressbar", { name: "Reading" });
    expect(bar.hasAttribute("aria-valuenow")).toBe(false);

    await state.progress({ accountId: "a1", phase: "classifying", processed: 10, total: 40 });
    await waitFor(() => expect(bar.getAttribute("aria-valuenow")).toBe("25"));
  });

  it("shows nothing without a live scan and unsubscribes on unmount (guards a fake timer or leaked listener)", async () => {
    // Guards: a fake timer showing progress with no scan, or a listener surviving unmount.
    setup([]);
    expect(await screen.findByRole("navigation", { name: "Main navigation" })).toBeTruthy();
    expect(indicator()).toBeNull();
    cleanup();

    const state = setup();
    expect(await screen.findByRole("progressbar", { name: "Reading" })).toBeTruthy();
    await waitFor(() => expect(state.emitters.get("a1")?.length).toBeGreaterThan(0));
    cleanup();
    await waitFor(() => expect(state.stopped).toBeGreaterThan(0));
    expect(indicator()).toBeNull();
  });
});
