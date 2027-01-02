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
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Options = {
  uncounted?: boolean;
  models?: ModelsStatus;
};

const harness = (opts: Options = {}) => {
  const chosen = new Set<string>();
  const calls: string[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "models.status": () => opts.models ?? UNAVAILABLE_STATUS,
      "models.retry": () => {
        calls.push("models.retry");
        return undefined;
      },
      "accounts.list": () => [
        { id: "acc-1", provider: "gmail" as const, displayName: "a@example.test" },
        { id: "acc-2", provider: "graph" as const, displayName: "b@example.test" },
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
      "settings.get": () => ({ notifications: true }),
      "reading.accounts": () =>
        ["acc-1", "acc-2"].map((accountId) => ({
          accountId,
          state: chosen.has(accountId) ? ("reading" as const) : ("waiting" as const),
          since: null,
          minutesLeft: null,
        })),
      "reading.count": () => ({
        status: opts.uncounted ? ("unavailable" as const) : ("counted" as const),
        read: null,
        depths: [117, 373, 649, 1119, 2433, 5002].map((found, i) => ({
          since: i === 5 ? null : `${2026 - i}-01-01T00:00:00.000Z`,
          count: opts.uncounted ? null : found,
          minutes: null,
        })),
      }),
      "reading.start": ({ accountId, depth }) => {
        calls.push(`reading.start:${accountId}:${depth}`);
        chosen.add(accountId);
        return undefined;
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
  };
};

beforeAll(async () => {
  harness();
  await screen.findByRole("button", { name: "Read my mailbox" }, { timeout: 30_000 });
  cleanup();
}, 60_000);

/** The button waits for the accounts to load before it can ask about them. */
const press = async () => {
  const button = await screen.findByRole("button", { name: "Read my mailbox" });
  await waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
  fireEvent.click(button);
};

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

  // Guards: a screen reader that hears the step twice, or an unnamed list of empty step dots.
  it("says the step once, as text", async () => {
    harness();
    expect(await screen.findByText("Step 2 of 2")).toBeTruthy();
    expect(screen.queryByRole("list", { name: /Step/ })).toBeNull();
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

  // Guards: reading before the user said how far back, or a user left on Setup afterwards.
  it("asks how far back for each account, then opens Overview", async () => {
    const h = harness();
    await press();
    for (const address of ["a@example.test", "b@example.test"]) {
      await screen.findByRole("dialog", { name: "How far back should I read?" });
      await screen.findByText(address);
      expect(await screen.findByText("1,119")).toBeTruthy();
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", { name: "Read my mailbox" }),
      );
      await waitFor(() => expect(h.calls.at(-1)).toContain("reading.start"));
    }
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
    expect(h.calls).toEqual(["reading.start:acc-1:12", "reading.start:acc-2:12"]);
    expect(h.router.history.canGoBack()).toBe(false);
  });

  // Guards: a mailbox that cannot be counted showing a guess, or not letting the user read it.
  it("reads the depth picked where nothing can be counted", async () => {
    const h = harness({ uncounted: true });
    await press();
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(/I can’t count these before reading/);
    expect(within(dialog).queryByText("Emails")).toBeNull();
    fireEvent.click(within(dialog).getByRole("radio", { name: "3 months" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Read my mailbox" }));
    await waitFor(() => expect(h.calls).toEqual(["reading.start:acc-1:3"]));
  });

  it("reads nothing when the question is cancelled", async () => {
    const h = harness();
    await press();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(h.calls).toEqual([]);
    expect(screen.getByRole("heading", { level: 1, name: "Connected." })).toBeTruthy();
  });

  // Guards: Setup asking for a model choice or naming a model, tier or file, and no sign of the download.
  it("shows 'Getting Pochi’s brain ready' with the size and time left, no model choice and no model name", async () => {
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
    expect(region.textContent).toContain("Getting Pochi’s brain ready");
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
    expect(region.textContent).toContain("Getting Pochi’s brain ready");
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
    expect(screen.queryByText("Getting Pochi’s brain ready")).toBeNull();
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
