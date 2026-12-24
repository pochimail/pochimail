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
import type { AppSettings } from "#shared/settings.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Saved = Pick<AppSettings, "rules" | "capabilities">;

type Options = {
  failSave?: boolean;
  failScanOnce?: string[];
  settingsFailures?: number;
  holdSave?: boolean;
  holdScan?: boolean;
  models?: ModelsStatus;
  address?: string;
};

const harness = (opts: Options = {}) => {
  let settingsFailures = opts.settingsFailures ?? 0;
  const failScan = new Set(opts.failScanOnce ?? []);
  let releaseSave = () => {};
  let releaseScan = () => {};
  const saveGate = opts.holdSave
    ? new Promise<void>((resolve) => {
        releaseSave = resolve;
      })
    : Promise.resolve();
  const scanGate = opts.holdScan
    ? new Promise<void>((resolve) => {
        releaseScan = resolve;
      })
    : Promise.resolve();
  const calls: string[] = [];
  const patches: object[] = [];
  let saved: Saved = {
    rules: [],
    capabilities: {
      "catch-what-matters": true,
      declutter: true,
      organize: true,
      "save-documents": true,
    },
  };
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
        { id: "acc-1", provider: "google" as const, displayName: opts.address ?? "a@example.test" },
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
      "settings.get": () => {
        if (settingsFailures > 0) {
          settingsFailures -= 1;
          throw new Error("unreadable");
        }
        return { ...saved, notifications: true };
      },
      "settings.update": async (patch) => {
        await saveGate;
        if (opts.failSave) throw new Error("disk full");
        calls.push("settings.update");
        patches.push(patch);
        saved = {
          rules: patch.rules ?? saved.rules,
          capabilities: patch.capabilities ?? saved.capabilities,
        };
        return undefined;
      },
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
    patches,
    saved: () => saved,
    releaseSave: () => releaseSave(),
    releaseScan: () => releaseScan(),
  };
};

beforeAll(async () => {
  harness();
  await screen.findAllByRole("checkbox", {}, { timeout: 30_000 });
  cleanup();
}, 60_000);

describe("Setup screen", () => {
  // Guards: Setup asking for an autonomy mode again (ADR 0021), or losing the address, the rules line or the reading note.
  it("asks one question with every capability on, names the account and says the app stays usable", async () => {
    harness();
    const boxes = await screen.findAllByRole("checkbox");
    expect(boxes).toHaveLength(4);
    for (const box of boxes) expect(box.getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByText(/Autopilot|Just look|Suggest/)).toBeNull();
    expect(await screen.findByRole("heading", { level: 1, name: "Connected." })).toBeTruthy();
    expect(
      screen.getByText("a@example.test is ready. What should I help with?").getAttribute("title"),
    ).toBe("a@example.test");
    expect(screen.getByRole("group", { name: /What should I help with\?/ })).toBeTruthy();
    expect(screen.getByText(/No autopilot to choose now/)).toBeTruthy();
    expect(screen.getByText("You can use the app while I read.")).toBeTruthy();
  });

  // Guards: a 70-character address that runs out of the masthead instead of wrapping.
  it("wraps a 70-character address anywhere inside the greeting", async () => {
    const address = `${"a".repeat(57)}@example.test`;
    harness({ address });
    const greeting = await screen.findByTitle(address);
    expect(address).toHaveLength(70);
    expect(greeting.className).toContain("wrap-anywhere");
  });

  // Guards: step dots hidden from screen readers, so the step list has no label or current step.
  it("reads the steps as a list labelled Step 2 of 2 with the current step marked", async () => {
    harness();
    const steps = await screen.findByRole("list", { name: "Step 2 of 2" });
    const items = within(steps).getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, "step"]);
  });

  // Guards: the whole page sliding with Pochi, a step that cuts in with reduced motion, or Pochi hopping then.
  it.each([
    [false, true],
    [true, false],
  ])("slides only the step in; reduced motion %s hops %s", async (reduced, hops) => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: reduced && query.includes("reduce"),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    harness();
    const step = (await screen.findAllByRole("checkbox"))[0]?.closest(".animate-screen-in");
    const heading = await screen.findByRole("heading", { level: 1, name: "Connected." });
    expect(step).toBeTruthy();
    expect(step?.contains(heading)).toBe(false);
    expect(step?.contains(screen.getByRole("region", { name: "What comes next" }))).toBe(false);
    expect(document.querySelector('[class*="motion-reduce:animate-none"] form')).toBeNull();
    await waitFor(() =>
      expect(document.querySelector(".animate-presence-hop") !== null).toBe(hops),
    );
  });

  it("Read my mailbox saves the choice, starts every account's scan and opens Overview (guards a dropped choice, a user left on Setup or sent back to it)", async () => {
    const h = harness();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Declutter" }));
    fireEvent.click(screen.getByRole("button", { name: "Read my mailbox" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
    expect(h.calls).toEqual(["settings.update", "scan.start:acc-1", "scan.start:acc-2"]);
    expect(h.saved().capabilities.declutter).toBe(false);
    expect(h.patches).toEqual([{ capabilities: h.saved().capabilities }]);
    expect(h.router.history.canGoBack()).toBe(false);
  });

  it("shows saving, then reading while the real save and scan-start calls run (guards unused poses)", async () => {
    const h = harness({ holdSave: true, holdScan: true });
    const pose = () => document.querySelector('[data-slot="pochi"]')?.getAttribute("data-pose");
    fireEvent.click(await screen.findByRole("button", { name: "Read my mailbox" }));
    await waitFor(() => expect(pose()).toBe("docs"));
    h.releaseSave();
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

  it("stays on Setup with an alert when saving fails (guards moving on with a scan nobody configured)", async () => {
    const h = harness({ failSave: true });
    fireEvent.click(await screen.findByRole("button", { name: "Read my mailbox" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't start checking/);
    expect(h.calls).toEqual([]);
    expect(screen.queryByRole("heading", { name: "Overview" })).toBeNull();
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

  it("disables Read my mailbox when no capability is checked (guards a scan with nothing enabled)", async () => {
    const h = harness();
    for (const box of await screen.findAllByRole("checkbox")) fireEvent.click(box);
    const button = screen.getByRole("button", { name: "Read my mailbox" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText("Choose at least one thing for me to help with.")).toBeTruthy();
    fireEvent.click(button);
    expect(h.calls).toEqual([]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Organize" }));
    expect(button.disabled).toBe(false);
  });

  it("shows an error and a retry when the saved choices cannot be read (guards an empty screen with no way out)", async () => {
    harness({ settingsFailures: 1 });
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load your choices/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Read my mailbox" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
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
  it("shows the download progress before the tier is known, without a tier line", async () => {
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
    expect(region.textContent).not.toMatch(
      /small local model|stronger local model|uses simple rules on this computer/,
    );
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
    await screen.findByRole("checkbox", { name: "Declutter" });
    expect(screen.queryByText("Getting Pochi's brain ready")).toBeNull();
    expect(await screen.findByText(/small local model/)).toBeTruthy();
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

  // Guards: the weak-machine promise missing on T0, or shown on a machine that runs a model.
  it.each([
    ["T0", /uses simple rules on this computer/, /local model/],
    ["T1", /small local model/, /simple rules/],
    ["T2", /stronger local model/, /simple rules/],
  ] as const)(
    "says in plain words what a %s machine does, and not the others' words",
    async (tier, shown, hidden) => {
      harness({
        models: {
          state: "ready",
          tier,
          failure: null,
          receivedBytes: 1,
          totalBytes: 1,
          etaSeconds: null,
          models: [],
        },
      });
      await screen.findByRole("checkbox", { name: "Declutter" });
      await waitFor(() => expect(document.body.textContent).toMatch(shown));
      expect(document.body.textContent).not.toMatch(hidden);
    },
  );
});
