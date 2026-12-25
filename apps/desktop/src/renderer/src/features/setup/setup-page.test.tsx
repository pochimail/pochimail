// @vitest-environment jsdom

import { bundledManifest } from "@pochimail/ai/manifest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import type { ModelsStatus } from "#shared/models-status.ts";
import { UNAVAILABLE_STATUS } from "#shared/models-status.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Options = {
  failScanOnce?: string[];
  holdScan?: boolean;
  models?: ModelsStatus;
};

const harness = (opts: Options = {}) => {
  const failScan = new Set(opts.failScanOnce ?? []);
  let releaseScan = () => {};
  const scanGate = opts.holdScan
    ? new Promise<void>((resolve) => {
        releaseScan = resolve;
      })
    : Promise.resolve();
  const calls: string[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "models.status": () => opts.models ?? UNAVAILABLE_STATUS,
      "models.retry": () => {
        calls.push("models.retry");
        return undefined;
      },
      "accounts.list": () => [
        { id: "acc-1", provider: "google" as const, displayName: "a@example.test" },
        { id: "acc-2", provider: "microsoft" as const, displayName: "b@example.test" },
      ],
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
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "settings.get": () => ({ rules: [], notifications: true }),
      "scan.start": async ({ accountId }) => {
        await scanGate;
        calls.push(`scan.start:${accountId}`);
        if (failScan.delete(accountId)) throw new Error("provider down");
        return { jobId: "job-1" };
      },
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/setup"] },
  );
  render(<App workerClient={client} router={router} />);
  return {
    router,
    calls,
    releaseScan: () => releaseScan(),
  };
};

beforeAll(async () => {
  harness();
  await screen.findByRole("button", { name: "Read my mailbox" }, { timeout: 30_000 });
  cleanup();
}, 60_000);

describe("Setup screen", () => {
  // Guards: Setup asking a question or an autonomy mode again (ADR 0021), or losing the address.
  it("asks nothing before reading", async () => {
    harness();
    expect(await screen.findByRole("heading", { level: 1, name: "Connected." })).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText(/Autopilot|Just look|Suggest/)).toBeNull();
  });

  // Guards: Setup left as one button over a blank area, with nothing about what reading gives.
  it("shows what reading gives: clean up, who waits and documents", async () => {
    harness();
    for (const name of ["Clean up", "Waiting on you", "Documents"])
      expect(await screen.findByRole("heading", { level: 2, name })).toBeTruthy();
  });

  // Guards: step dots hidden from screen readers, so the step list has no label or current step.
  it("reads the steps as a list labelled Step 2 of 2 with the current step marked", async () => {
    harness();
    const steps = await screen.findByRole("list", { name: "Step 2 of 2" });
    const items = within(steps).getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, "step"]);
  });

  // Guards: the next step sliding in instead of appearing in place, or Pochi hopping with reduced motion.
  it.each([
    [false, true],
    [true, false],
  ])("shows the step without sliding; reduced motion %s hops %s", async (reduced, hops) => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: reduced && query.includes("reduce"),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    harness();
    await screen.findByRole("heading", { level: 1, name: "Connected." });
    expect(document.querySelector('[class*="animate-screen"]')).toBeNull();
    await waitFor(() =>
      expect(document.querySelector(".animate-presence-hop") !== null).toBe(hops),
    );
  });

  it("Read my mailbox starts every account's scan and opens Overview (guards a user left on Setup or sent back to it)", async () => {
    const h = harness();
    fireEvent.click(await screen.findByRole("button", { name: "Read my mailbox" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
    expect(h.calls).toEqual(["scan.start:acc-1", "scan.start:acc-2"]);
    expect(h.router.history.canGoBack()).toBe(false);
  });

  it("shows reading while the scan-start calls run (guards an unused pose)", async () => {
    const h = harness({ holdScan: true });
    const pose = () => document.querySelector('[data-slot="pochi"]')?.getAttribute("data-pose");
    fireEvent.click(await screen.findByRole("button", { name: "Read my mailbox" }));
    await waitFor(() => expect(pose()).toBe("reading"));
    h.releaseScan();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
  });

  it("a double click on Read my mailbox starts each scan once (guards duplicate scans)", async () => {
    const h = harness();
    const button = await screen.findByRole("button", { name: "Read my mailbox" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
    expect(h.calls.filter((call) => call.startsWith("scan.start"))).toEqual([
      "scan.start:acc-1",
      "scan.start:acc-2",
    ]);
  });

  it("a retry after one account's scan failed starts only that account (guards a duplicate scan on the account that already runs)", async () => {
    const h = harness({ failScanOnce: ["acc-2"] });
    fireEvent.click(await screen.findByRole("button", { name: "Read my mailbox" }));
    await screen.findByRole("alert");
    expect(screen.queryByRole("heading", { name: "Overview" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Read my mailbox" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
    expect(h.calls.filter((call) => call === "scan.start:acc-1")).toHaveLength(1);
    expect(h.calls.filter((call) => call === "scan.start:acc-2")).toHaveLength(2);
  });

  // Guards: Setup asking for a model choice or naming a model, tier or file, and no sign of the download.
  it("shows 'Getting Pochi's brain ready' with the size and time left, no model choice and no model name", async () => {
    harness({
      models: {
        state: "downloading",
        tier: "T1",
        failure: null,
        receivedBytes: 300 * 1024 ** 2,
        totalBytes: 1500 * 1024 ** 2,
        etaSeconds: 240,
        models: [],
      },
    });
    const region = await screen.findByRole("status", { name: /brain ready/ });
    expect(region.textContent).toContain("Getting Pochi's brain ready");
    expect(region.textContent).toMatch(/1\.2 GB left/);
    expect(region.textContent).toContain("A few minutes");
    expect(screen.queryByRole("radio", { name: /model|brain/i })).toBeNull();
    const text = document.body.textContent ?? "";
    for (const name of [
      bundledManifest.models.map((m) => m.id),
      ["T0", "T1", "T2", "gguf", "onnx"],
    ].flat())
      expect(text, name).not.toContain(name);
  });

  // Guards: no progress at all while the machine is still being measured (tier unknown), as the macOS runner showed.
  it("shows the download progress before the tier is known", async () => {
    harness({
      models: {
        state: "downloading",
        tier: null,
        failure: null,
        receivedBytes: 0,
        totalBytes: 0,
        etaSeconds: null,
        models: [],
      },
    });
    const region = await screen.findByRole("status", { name: /brain ready/ });
    expect(region.textContent).toContain("Getting Pochi's brain ready");
  });

  it("shows nothing before sign-in or when the models are ready, and a failed download offers Try again", async () => {
    const ready = harness({
      models: {
        state: "ready",
        tier: "T1",
        failure: null,
        receivedBytes: 1,
        totalBytes: 1,
        etaSeconds: null,
        models: [],
      },
    });
    await screen.findByRole("button", { name: "Read my mailbox" });
    expect(screen.queryByText("Getting Pochi's brain ready")).toBeNull();
    expect(ready.calls).toEqual([]);
    cleanup();
    const failed = harness({
      models: {
        state: "failed",
        tier: "T1",
        failure: "hash-mismatch",
        receivedBytes: 0,
        totalBytes: 9,
        etaSeconds: null,
        models: [],
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(failed.calls.join()).toBe("models.retry"));
  });
});
