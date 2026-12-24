// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { clearScanFailure } from "#renderer/lib/scan-failure.ts";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  clearScanFailure();
  window.localStorage.clear();
});

type Job = OutputOf<"scan.status">[number];
const zero = { personal: 0, transactional: 0, notification: 0, newsletter: 0, promotion: 0 };

const setup = (jobs: Job[] = [], accountIds = ["a1"], digestAt?: string, path = "/settings") => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const state = {
    jobs: [...jobs],
    digestAt: undefined as string | undefined,
    calls: [] as string[],
    failStart: false,
    failStatus: false,
    checks: 0,
    checkResults: [] as OutputOf<"sync.now">["results"],
    release: undefined as (() => void) | undefined,
    holdStart: false,
    emitters: new Map<string, ((event: EventOf<"scan.progress">) => void)[]>(),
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
      "accounts.list": () =>
        accountIds.map((id) => ({
          id,
          provider: "google" as const,
          displayName: `${id}@example.test`,
        })),
      "mailbox.types": () => zero,
      "mailbox.arrivals": ({ windows }) =>
        windows.map(({ accountId }) => ({
          accountId,
          types: { ...zero, newsletter: 12 },
          unclassified: 0,
        })),
      "digest.get": () => ({
        ready: false,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        ...(state.digestAt === undefined ? {} : { generatedAt: state.digestAt }),
      }),
      "scan.status": ({ accountIds: asked }) => {
        if (state.failStatus) throw new Error("down");
        return state.jobs.filter((job) => asked.includes(job.accountId));
      },
      "sync.now": () => {
        state.checks++;
        return { results: state.checkResults };
      },
      "scan.start": async ({ accountId }) => {
        state.calls.push(`start:${accountId}`);
        if (state.failStart) throw new Error("down");
        if (state.holdStart)
          await new Promise<void>((resolve) => {
            state.release = resolve;
          });
        return { jobId: `job-${accountId}` };
      },
      "accounts.reconnect": ({ accountId }) => {
        state.calls.push(`reconnect:${accountId}`);
        return { status: "reconnected" as const };
      },
      "scan.pause": ({ jobId }) => {
        state.calls.push(`pause:${jobId}`);
        state.jobs = state.jobs.map((job) =>
          job.jobId === jobId ? { ...job, status: "paused" } : job,
        );
      },
      "scan.resume": ({ jobId }) => {
        state.calls.push(`resume:${jobId}`);
        state.jobs = state.jobs.map((job) =>
          job.jobId === jobId ? { ...job, status: "running" } : job,
        );
      },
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
        rules: [],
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
        return undefined;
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
  state.digestAt = digestAt;
  render(<App workerClient={client} router={router} />);
  return state;
};

const line = () => document.querySelector<HTMLElement>('[data-slot="scan-status-line"]');
const statusOf = () => line()?.getAttribute("data-status");
const inLine = () => {
  const found = line();
  if (found === null) throw new Error("the status line is not mounted");
  return within(found);
};

describe("the check at launch and what the page says", () => {
  // Guards: a first read interrupted before a relaunch, never looked at again until the next poll.
  it("asks the worker to check every account once", async () => {
    const state = setup();
    await waitFor(() => expect(state.checks).toBe(1));
  });

  // Guards: a launch with no connection that looks like any other launch.
  it("says offline when the launch check finds no connection", async () => {
    const state = setup();
    state.checkResults = [{ accountId: "a1", result: { status: "offline" } }];
    await waitFor(() => expect(statusOf()).toBe("offline"));
  });

  // Guards: "the read stopped before the end" said of a mailbox already read, offline at launch.
  it("calls no read stopped when only the launch check of a read account is offline", async () => {
    const state = setup([], ["a1"], undefined, "/cleanup");
    state.checkResults = [{ accountId: "a1", result: { status: "offline" } }];
    await waitFor(() => expect(statusOf()).toBe("offline"));
    expect(screen.queryByText("The read stopped before the end.")).toBeNull();
  });

  // Guards: a Retry that shows nothing while the worker has not answered.
  it("says it is checking until a retry is answered", async () => {
    const state = setup();
    state.holdStart = true;
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "unknown" });
    await userEvent.setup().click(await screen.findByRole("button", { name: /^Retry/ }));
    await waitFor(() => expect(inLine().getByRole("status").textContent).toBe("Checking…"));
    state.release?.();
  });

  // Guards: at a narrow width, a failed scan that is only an icon in the sidebar.
  it("says the failure in the page when the sidebar has no room for words", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly report: ResizeObserverCallback) {}
        observe() {
          this.report(
            [{ contentRect: { width: 720 } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({
      type: "ScanFailed",
      accountId: "a1",
      reason: "rate-limited",
      resumeAt: Date.now() + 3_600_000,
    });
    await waitFor(() =>
      expect(document.querySelector('[data-slot="status-line"]')?.textContent).toContain(
        "asked me to slow down. I can go on after",
      ),
    );
  });
});

describe("scan status line", () => {
  it("offers Check now with the platform's shortcut and starts every account (guards a scan that starts only the first account)", async () => {
    // Guards: a footer without Check now, a shortcut label of another platform, or a check that starts one account.
    const state = setup([], ["a1", "a2"]);
    const scan = await screen.findByRole("button", { name: /^Check now/ });
    expect(scan.textContent).toContain("Ctrl+R");
    await waitFor(() => expect(statusOf()).toBe("idle"));
    expect(inLine().getByText("Nothing checked yet")).toBeTruthy();
    await userEvent.setup().click(scan);
    await waitFor(() => expect(state.calls).toEqual(["start:a1", "start:a2"]));
  });

  it("starts a scan from the keyboard shortcut on any screen and ignores it while one runs (guards a second job on top of a running scan)", async () => {
    // Guards: the shortcut doing nothing, or starting a scan while one already runs.
    const state = setup();
    await screen.findByRole("button", { name: /^Check now/ });
    fireEvent.keyDown(window, { key: "r", ctrlKey: true });
    await waitFor(() => expect(state.calls).toEqual(["start:a1"]));

    state.jobs = [{ accountId: "a1", jobId: "job-a1", status: "running", processed: 1 }];
    await state.progress({ accountId: "a1", phase: "classifying", processed: 1, total: 10 });
    await waitFor(() => expect(statusOf()).toBe("scanning"));
    fireEvent.keyDown(window, { key: "r", ctrlKey: true });
    expect(state.calls).toEqual(["start:a1"]);
  });

  it("pauses and resumes only live jobs through the worker, and offers no other action (guards Pause that restarts finished scans, or a second control)", async () => {
    // Guards: Pause that starts a scan, or a state with more than one action.
    const user = userEvent.setup();
    const state = setup([{ accountId: "a1", jobId: "job-a1", status: "running", processed: 10 }]);
    await user.click(await screen.findByRole("button", { name: "Pause" }));
    expect(await screen.findByRole("button", { name: "Resume" })).toBeTruthy();
    expect(statusOf()).toBe("paused");
    expect(inLine().getAllByRole("button")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Resume" }));
    expect(await screen.findByRole("button", { name: "Pause" })).toBeTruthy();
    expect(state.calls).toEqual(["pause:job-a1", "resume:job-a1"]);
  });

  // Guards: a scan of another account hidden from the only scan bar, or a Pause that does nothing to the scan shown.
  it("shows a scan of an account the selection hides, and pauses that scan", async () => {
    const user = userEvent.setup();
    const state = setup(
      [{ accountId: "a2", jobId: "job-a2", status: "running", processed: 10 }],
      ["a1", "a2"],
      undefined,
      "/settings?account=a1",
    );
    await screen.findByRole("button", { name: "Pause" });
    expect(document.querySelectorAll('[data-slot="scan-progress"]')).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Pause" }));
    await waitFor(() => expect(state.calls).toEqual(["pause:job-a2"]));
  });

  // Guards: another account's scan blocking the selected one from starting.
  it("starts the selected account from the shortcut while the line shows another account's scan", async () => {
    const state = setup(
      [{ accountId: "a2", jobId: "job-a2", status: "running", processed: 10 }],
      ["a1", "a2"],
      undefined,
      "/settings?account=a1",
    );
    await screen.findByRole("button", { name: "Pause" });
    fireEvent.keyDown(window, { key: "r", ctrlKey: true });
    await waitFor(() => expect(state.calls).toEqual(["start:a1"]));
  });

  // Guards: a finished scan of an account neither selected nor live counted into the scan shown.
  it("counts only the selected accounts and the live scans", async () => {
    const state = setup(
      [{ accountId: "a2", jobId: "job-a2", status: "running", processed: 0 }],
      ["a1", "a2", "a3"],
      undefined,
      "/settings?account=a1",
    );
    await state.progress({ accountId: "a3", phase: "done", processed: 900, total: 900 });
    await state.progress({ accountId: "a2", phase: "classifying", processed: 10, total: null });
    expect(await inLine().findByText("10")).toBeTruthy();
  });

  // Guards: an icon-only Pause or Resume whose meaning shows only to assistive tech.
  it("names the icon-only Pause in a tooltip", async () => {
    const user = userEvent.setup();
    setup([{ accountId: "a1", jobId: "job-a1", status: "running", processed: 10 }]);
    await user.hover(await screen.findByRole("button", { name: "Pause" }));
    expect((await screen.findByRole("tooltip")).textContent).toBe("Pause");
  });

  it("shows Resume when the app opens while the worker's scan is paused (guards pause state kept only in the component)", async () => {
    setup([{ accountId: "a1", jobId: "job-a1", status: "paused", processed: 400 }]);
    expect(await screen.findByRole("button", { name: "Resume" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });

  it("shows the count read, and the total once every account knows it (guards a stale total, or a percentage with no count)", async () => {
    // Guards: a total that is not this scan's (a stale "800"), or a count that does not follow the scan.
    const state = setup([{ accountId: "a1", jobId: "j1", status: "running", processed: 0 }]);
    await waitFor(() => expect(statusOf()).toBe("scanning"));
    await state.progress({ accountId: "a1", phase: "classifying", processed: 2016, total: null });
    expect(await inLine().findByText("2,016")).toBeTruthy();
    expect(inLine().queryByText(/ of /)).toBeNull();

    await state.progress({ accountId: "a1", phase: "classifying", processed: 2016, total: 4800 });
    expect(await inLine().findByText("2,016 of 4,800")).toBeTruthy();
  });

  it("says it checked just now when the scan ends and offers Check again, which starts a new scan (guards a stale scanning line, or a done line with no way to check again)", async () => {
    // Guards: a status line that stays on "scanning" after the scan ended, or offers nothing right after a scan.
    const state = setup([{ accountId: "a1", jobId: "j1", status: "running", processed: 0 }]);
    await waitFor(() => expect(statusOf()).toBe("scanning"));
    state.jobs = [];
    await state.progress({ accountId: "a1", phase: "done", processed: 200, total: 200 });
    await waitFor(() => expect(statusOf()).toBe("done"));
    expect(inLine().getByText("Checked just now")).toBeTruthy();
    const again = inLine().getByRole("button", { name: /^Check again/ });
    expect(again.textContent).toContain("Ctrl+R");
    await userEvent.setup().click(again);
    await waitFor(() => expect(state.calls).toEqual(["start:a1"]));
  });

  it("says how many emails are new when a check ends", async () => {
    // Guards: a done line that drops the new emails the check found, or shows a count no check found.
    window.localStorage.setItem(
      "pochimail.whatsNew",
      JSON.stringify({ a1: { since: null, startedAt: 1000, opened: [] } }),
    );
    const state = setup([{ accountId: "a1", jobId: "j1", status: "running", processed: 0 }]);
    await waitFor(() => expect(statusOf()).toBe("scanning"));
    state.jobs = [];
    await state.progress({
      accountId: "a1",
      phase: "done",
      processed: 12,
      total: 12,
      startedAt: 2000,
    });
    expect(await inLine().findByText("Checked just now · 12 new")).toBeTruthy();
  });

  it("offers Retry after an offline failure and starts the scan by itself when the network is back (guards a scan left stopped after the connection returned)", async () => {
    // Guards: an offline line with no way forward, or a scan that waits for a click after the network returned.
    const user = userEvent.setup();
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "Online" });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(state.calls).toEqual([]);

    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "offline" });
    await waitFor(() => expect(statusOf()).toBe("offline"));
    expect(inLine().getByText("Offline. I’ll pick up when you’re back.")).toBeTruthy();
    await user.click(inLine().getByRole("button", { name: /^Retry/ }));
    await waitFor(() => expect(state.calls).toEqual(["start:a1"]));
    await waitFor(() => expect(statusOf()).toBe("idle"));

    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "offline" });
    await waitFor(() => expect(statusOf()).toBe("offline"));
    state.appEvents({ type: "Online" });
    await waitFor(() => expect(state.calls).toEqual(["start:a1", "start:a1"]));
    await waitFor(() => expect(statusOf()).toBe("idle"));
  });

  it("resumes from the window's own online event, without the worker saying Online (guards a scan left stopped because the worker's Online comes late)", async () => {
    // Guards: a resume that waits for the worker's Online, which arrives only after a retried sync settled.
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "offline" });
    await waitFor(() => expect(statusOf()).toBe("offline"));
    window.dispatchEvent(new Event("online"));
    await waitFor(() => expect(state.calls).toEqual(["start:a1"]));
    await waitFor(() => expect(statusOf()).toBe("idle"));
  });

  it("drops an account whose scan completed from the offline failure, and leaves accounts with a live scan alone (guards a finished scan restarted, or a paused one un-paused)", async () => {
    // Guards: resume restarting an account that finished meanwhile, or starting over a paused or running scan.
    const state = setup([], ["a1", "a2", "a3"]);
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    for (const accountId of ["a1", "a2", "a3"])
      state.appEvents({ type: "ScanFailed", accountId, reason: "offline" });
    await waitFor(() => expect(statusOf()).toBe("offline"));
    state.appEvents({ type: "ScanCompleted", accountId: "a1", processed: 5 });
    state.jobs = [{ accountId: "a2", jobId: "job-a2", status: "paused", processed: 3 }];
    state.appEvents({ type: "Online" });
    await waitFor(() => expect(state.calls).toEqual(["start:a3"]));
    expect(state.calls).not.toContain("resume:job-a2");
    expect(state.calls).not.toContain("start:a1");
    expect(state.calls).not.toContain("start:a2");
  });

  it("says so when the scan cannot start again after the network returned (guards a silent failure of the automatic start)", async () => {
    // Guards: an automatic start that fails and leaves the line saying nothing.
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "offline" });
    await waitFor(() => expect(statusOf()).toBe("offline"));
    state.failStart = true;
    state.appEvents({ type: "Online" });
    await waitFor(() => expect(statusOf()).toBe("error"));
    expect(inLine().getByText("Something interrupted the scan. Nothing was changed.")).toBeTruthy();
    expect(inLine().getByRole("button", { name: /^Retry/ })).toBeTruthy();
  });

  it("shows an error with Retry and starts nothing when the live jobs cannot be read after the network returned (guards a scan started over a job it could not see)", async () => {
    // Guards: a resume that starts scans blind when scan.status fails, or leaves the line silent.
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "offline" });
    await waitFor(() => expect(statusOf()).toBe("offline"));
    state.failStatus = true;
    state.appEvents({ type: "Online" });
    await waitFor(() => expect(statusOf()).toBe("error"));
    expect(inLine().getByRole("button", { name: /^Retry/ })).toBeTruthy();
    expect(state.calls).toEqual([]);
  });

  it("offers Retry with the reason for any other failure, and the network coming back does not restart it (guards a silent failure, or a scan started for a failure the network did not cause)", async () => {
    // Guards: a failure with no words, or an automatic restart of a scan that did not stop for lack of network.
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "model-unavailable" });
    await waitFor(() => expect(statusOf()).toBe("error"));
    expect(
      inLine().getByText("The local model isn’t ready yet. Try again in a moment."),
    ).toBeTruthy();
    state.appEvents({ type: "Online" });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(state.calls).toEqual([]);
    await userEvent.setup().click(inLine().getByRole("button", { name: /^Retry/ }));
    await waitFor(() => expect(state.calls).toEqual(["start:a1"]));
    await waitFor(() => expect(statusOf()).toBe("idle"));
  });

  it("offers Reconnect, not Retry, when a sign-in expired, and opens the reconnect flow for that account (guards a Retry that fails again until the person signs in)", async () => {
    // Guards: a Retry that cannot work, or a Reconnect that does not reach the account that lost access.
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "NeedsReauth", accountId: "a1", provider: "Gmail" });
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "auth-expired" });
    await waitFor(() => expect(statusOf()).toBe("error"));
    expect(inLine().getByText("An account needs to be reconnected.")).toBeTruthy();
    expect(inLine().queryByRole("button", { name: /^Retry/ })).toBeNull();
    await userEvent.setup().click(await inLine().findByRole("button", { name: "Reconnect" }));
    await waitFor(() => expect(state.calls).toEqual(["reconnect:a1"]));
  });

  it("drops a failure once a later scan has finished (guards an error that outlives the scan that fixed it)", async () => {
    // Guards: an old failure shown again after a later scan completed.
    const state = setup();
    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.appEvents({ type: "ScanFailed", accountId: "a1", reason: "rate-limited" });
    await waitFor(() => expect(statusOf()).toBe("error"));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await state.progress({ accountId: "a1", phase: "done", processed: 50, total: 50 });
    await waitFor(() => expect(statusOf()).toBe("done"));
  });

  // Guards: "Nothing checked yet" for a scan that ended before the shell mounted, because its live event was missed.
  it("says when the last scan ended from the worker's state, without any live event, and follows a newer one (guards a line that depends on catching the scan's events)", async () => {
    const minutes = (count: number) => new Date(Date.now() - count * 60_000).toISOString();
    const state = setup([], ["a1"], minutes(4));
    await waitFor(() => expect(statusOf()).toBe("idle"));
    expect(await inLine().findByText(/^Checked 4 min\.? ago$/)).toBeTruthy();
    expect(inLine().queryByText("Nothing checked yet")).toBeNull();
    expect(inLine().getByRole("button", { name: /^Check now/ })).toBeTruthy();

    await waitFor(() => expect(state.listeners.length).toBeGreaterThan(0));
    state.digestAt = new Date().toISOString();
    state.appEvents({ type: "DigestReady", itemCount: 0 });
    expect(await inLine().findByText("Checked just now")).toBeTruthy();
  });
});
