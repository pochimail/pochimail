// Guards: a first launch that stays rules-only after the models arrive, a retry that goes nowhere, and a status the screens never hear about.

import type { Classifier } from "@pochimail/classification/ports/classifier";
import { RULES_UNSURE_REASON } from "@pochimail/classification/rules/rules-classifier";
import { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createLogger } from "@pochimail/logger/logger";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import { describe, expect, it, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import type { ModelsStatus } from "#shared/models-status.ts";
import { createWorkerApp } from "#worker/app.ts";
import { createFixtureAdapters } from "#worker/fixture-adapters.ts";
import type { ModelsControl } from "./model-host-client.ts";

const silent = createLogger({ sink: { write: () => {} } });
const status = (over: Partial<ModelsStatus>): ModelsStatus => ({
  state: "idle",
  tier: "T1",
  failure: null,
  receivedBytes: 0,
  totalBytes: 100,
  etaSeconds: null,
  models: [],
  ...over,
});

async function launch() {
  const timer = createFakeTimer();
  let ready = false;
  // Rules only until the models are ready; then the heads decide.
  const classifier: Classifier = {
    classify: async (messages) =>
      ok(
        messages.map((m) => ({
          messageId: m.id,
          category: "notification" as const,
          confidence: 0.5,
          reasons: [ready ? "heads.notification" : RULES_UNSURE_REASON],
        })),
      ),
  };
  const adapters = await createFixtureAdapters({
    scale: "small",
    timer,
    logger: silent,
    deviceName: () => "Mac",
    classifier,
    newJobId: () => "job-1",
  });
  let current = status({});
  const calls: string[] = [];
  const models: ModelsControl = {
    status: async () => current,
    start: async () => {
      calls.push("start");
      if (current.state === "idle") current = status({ state: "downloading" });
    },
    retry: async () => void calls.push("retry"),
    select: async (id) => {
      calls.push(`select:${id}`);
      return id === "small" || id === null;
    },
    verify: async () => void calls.push("verify"),
    remove: async (id) => void calls.push(`delete:${id}`),
    onRestart: () => undefined,
  };
  const app = createWorkerApp({ ...adapters, models });
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), app.handlers);
  const client = createRpcClient(fromDomPort(port1));
  const events: EventOf<"app.events">[] = [];
  client.subscribe("app.events", undefined, (event) => events.push(event));
  return {
    client,
    events,
    calls,
    adapters,
    timer,
    set: (next: ModelsStatus) => {
      current = next;
      if (next.state === "ready") ready = true;
    },
    close: () => {
      port1.close();
      port2.close();
    },
  };
}

describe("first-launch models over the real IPC layer", () => {
  it("downloads, then re-classifies the mail the rules left unsure, with no new scan", async () => {
    const h = await launch();
    const account = unwrap(await h.adapters.uow.reads.accounts.list(h.adapters.workspaceId))[0];
    if (account === undefined) throw new Error("fixture account");
    await h.client.call("scan.start", { accountId: account.id });
    await vi.waitFor(() => expect(h.events.map((e) => e.type)).toContain("ScanCompleted"));
    const reasons = async () => {
      const all = unwrap(
        await h.adapters.uow.reads.derived.list(h.adapters.workspaceId, account.id, { limit: 50 }),
      );
      return all.items.map((d) => d.reason);
    };
    expect((await reasons()).every((r) => r === RULES_UNSURE_REASON)).toBe(true);

    // The download was started at launch, because an account exists; screens follow it.
    await vi.waitFor(() => expect(h.calls).toContain("start"));
    await h.client.call("models.status");
    h.set(status({ state: "downloading", receivedBytes: 40 }));
    h.timer.advance(2_000);
    await vi.waitFor(() => expect(h.events.map((e) => e.type)).toContain("ModelsStatusChanged"));
    expect(await h.client.call("models.status")).toMatchObject({ state: "downloading" });

    h.set(status({ state: "ready", receivedBytes: 100 }));
    h.timer.advance(2_000);
    await vi.waitFor(async () =>
      expect((await reasons()).every((r) => r === "heads.notification")).toBe(true),
    );
    expect(await h.client.call("models.status")).toMatchObject({ state: "ready" });
    expect(MessageId).toBeDefined();
    h.close();
  });

  it("a failed download is announced and models.retry reaches the host", async () => {
    const h = await launch();
    await vi.waitFor(() => expect(h.calls).toContain("start"));
    await h.client.call("models.status");
    h.set(status({ state: "downloading", receivedBytes: 10 }));
    h.timer.advance(2_000);
    await vi.waitFor(() => expect(h.events.map((e) => e.type)).toContain("ModelsStatusChanged"));
    h.set(status({ state: "failed", failure: "hash-mismatch" }));
    h.timer.advance(2_000);
    await h.client.call("models.retry");
    expect(h.calls).toContain("retry");
    await vi.waitFor(() => expect(h.events.map((e) => e.type)).toContain("ModelDownloadFailed"));
    h.close();
  });

  // Guards: a choice the host refused being saved, a URL or path reaching the host, and a choice lost on restart.
  it("saves only a model the host accepted, rejects anything that is not a manifest id, and passes verify and delete", async () => {
    const h = await launch();
    const saved = async () => {
      const read = await h.adapters.settings.get(h.adapters.workspaceId);
      return read.ok ? read.value.aiModel : "unreadable";
    };
    expect(await h.client.call("models.select", { modelId: "big" })).toBe(false);
    expect(await saved()).toBeNull();
    expect(await h.client.call("models.select", { modelId: "small" })).toBe(true);
    expect(await saved()).toBe("small");
    await expect(
      h.client.call("models.select", { modelId: "https://example.com/model.gguf" }),
    ).rejects.toThrow();
    await expect(h.client.call("models.delete", { modelId: "../../etc" })).rejects.toThrow();
    expect(h.calls.filter((c) => c.startsWith("select:"))).toEqual(["select:big", "select:small"]);
    expect(await h.client.call("models.select", { modelId: null })).toBe(true);
    expect(await saved()).toBeNull();
    await h.client.call("models.verify");
    await h.client.call("models.delete", { modelId: "small" });
    expect(h.calls).toEqual(expect.arrayContaining(["verify", "delete:small"]));
    h.close();
  });
});
