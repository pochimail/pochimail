// Guards: a download nobody hears about, polling that never stops, and a failure with no way to retry.
import { describe, expect, it } from "vitest";
import type { EventOf } from "../shared/ipc/contract.ts";
import type { ModelsStatus } from "../shared/models-status.ts";
import { createModelsWatch } from "./models-watch.ts";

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

function setup(script: ModelsStatus[], onReady: () => void = () => undefined) {
  const events: EventOf<"app.events">[] = [];
  let tick: (() => void) | undefined;
  let polls = 0;
  const calls: string[] = [];
  const watch = createModelsWatch({
    models: {
      status: async () => script[Math.min(polls++, script.length - 1)] as ModelsStatus,
      start: async () => void calls.push("start"),
      retry: async () => void calls.push("retry"),
      select: async () => false,
      verify: async () => undefined,
      remove: async () => undefined,
      onRestart: () => undefined,
    },
    timer: {
      set: (fn) => {
        tick = fn;
        return () => undefined;
      },
    },
    emit: (event) => events.push(event),
    choice: async () => undefined,
    onReady,
  });
  const advance = async () => {
    const run = tick;
    tick = undefined;
    run?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { watch, events, calls, advance, pending: () => tick !== undefined };
}

describe("createModelsWatch", () => {
  it("announces the start and every change, then stops polling when ready", async () => {
    const { watch, events, advance, pending } = setup([
      status({ state: "downloading" }),
      status({ state: "downloading", receivedBytes: 50 }),
      status({ state: "ready", receivedBytes: 100 }),
    ]);
    await watch.start();
    await advance();
    await advance();
    expect(events.map((e) => e.type)).toEqual([
      "ModelDownloadStarted",
      "ModelsStatusChanged",
      "ModelsStatusChanged",
      "ModelsStatusChanged",
    ]);
    expect(pending()).toBe(false);
  });

  it("tells about a failure once and retry asks the host again", async () => {
    const { watch, events, calls } = setup([status({ state: "failed", failure: "hash-mismatch" })]);
    await watch.start();
    await watch.retry();
    expect(events.filter((e) => e.type === "ModelDownloadFailed")).toHaveLength(1);
    expect(calls).toEqual(["start", "retry"]);
  });

  // Guards: stored mail never getting its second look once the models are ready, or getting it on every poll.
  it("announces ready once", async () => {
    let ready = 0;
    const { watch, advance } = setup(
      [status({ state: "downloading" }), status({ state: "ready" }), status({ state: "ready" })],
      () => void ready++,
    );
    await watch.start();
    await advance();
    await watch.retry();
    expect(ready).toBe(1);
  });
});
