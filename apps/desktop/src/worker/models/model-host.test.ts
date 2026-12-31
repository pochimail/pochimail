import { AiUnavailable } from "@pochimail/classification/errors";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import {
  createFakeEmbedder,
  createFakeLlmProvider,
} from "@pochimail/classification/testing/fake-ai";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { makeMessage } from "@pochimail/classification/testing/samples";
import { createCancelSource } from "@pochimail/kernel/common";
import { createLogger } from "@pochimail/logger/logger";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import { generateMailbox } from "@pochimail/testing/fixture-mailbox/generator";
import { describe, expect, it, vi } from "vitest";
import { superviseModelHost } from "#main/model-host-supervisor.ts";
import { type ModelHostEngine, serveModelHost } from "#model-host/serve.ts";
import { DEMO_SEED } from "#shared/demo.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createWorkerApp } from "#worker/app.ts";
import { createFixtureAdapters } from "#worker/fixture-adapters.ts";
import { createFakeHostFactory } from "#worker/test-support/fake-model-host.ts";
import { createModelHostClient } from "./model-host-client.ts";

const silent = createLogger({ sink: { write: () => {} } });
const mailbox = generateMailbox({ seed: DEMO_SEED, scale: "small" });
const labels = new Map(mailbox.labels.messages.map((l) => [l.messageId, l.category] as const));
const FIRST_ACCOUNT = mailbox.accounts[0]?.id ?? "";
const FIRST_ACCOUNT_SIZE = mailbox.labels.messages.filter(
  (l) => l.accountId === FIRST_ACCOUNT,
).length;

const wire = (engineFor: (generation: number) => Classifier, options: { waitMs?: number } = {}) => {
  const timer = createFakeTimer();
  const client = createModelHostClient({ timer, ...options });
  const factory = createFakeHostFactory(engineFor);
  const supervisor = superviseModelHost({
    fork: factory.fork,
    worker: {
      postMessage: (_message, [port]) => {
        if (port === undefined) return client.markUnavailable();
        const ours = port as unknown as MessagePort;
        ours.start();
        client.attach(fromDomPort(ours));
      },
    },
    createChannel: () => new MessageChannel() as never,
    timer,
    logger: silent,
  });
  return { timer, client, supervisor, ...factory };
};

describe("model host process", () => {
  it("killing the host does not take the worker down: it restarts and the scan continues (guards a model crash ending the scan or the app)", async () => {
    const wired = wire((generation) =>
      generation === 0
        ? { classify: () => new Promise(() => {}) }
        : createGroundTruthClassifier(labels),
    );
    let jobs = 0;
    const adapters = await createFixtureAdapters({
      scale: "small",
      timer: wired.timer,
      logger: silent,
      classifier: wired.client.classifier,
      newJobId: () => `job-${++jobs}`,
    });
    const app = createWorkerApp(adapters);
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    serveRpc(fromDomPort(port2), silentLogger, app.handlers);
    const rpc = createRpcClient(fromDomPort(port1));
    const events: string[] = [];
    rpc.subscribe("app.events", undefined, (event) => events.push(event.type));

    await rpc.call("scan.start", { accountId: FIRST_ACCOUNT });
    await vi.waitFor(() => expect(wired.hosts).toHaveLength(1));
    wired.hosts[0]?.kill();

    expect(await rpc.call("app.state")).toMatchObject({ status: "ready" });
    wired.timer.advance(500);
    await vi.waitFor(() => expect(events).toContain("ScanCompleted"));
    await app.idle();
    expect(wired.hosts).toHaveLength(2);
    expect((await rpc.call("overview.get", {})).scanned).toBe(FIRST_ACCOUNT_SIZE);
    wired.supervisor.stop();
    port1.close();
    port2.close();
  });

  it("a host silent for under a minute is kept, then killed and replaced (guards a slow machine's host restarted in a loop, and a hung one blocking every scan)", () => {
    const wired = wire(() => createGroundTruthClassifier(labels));
    wired.hosts[0]?.mute();
    for (let beat = 0; beat < 12; beat += 1) wired.timer.advance(5_000);
    wired.timer.advance(500);
    expect(wired.hosts).toHaveLength(1);
    wired.timer.advance(5_000);
    wired.timer.advance(500);
    expect(wired.hosts).toHaveLength(2);
    wired.supervisor.stop();
  });

  it("hosts that never answer are given up on (guards a hung host forked again every minute for ever)", () => {
    const wired = wire(() => createGroundTruthClassifier(labels));
    for (let elapsed = 0; elapsed < 600_000; elapsed += 100) {
      wired.hosts.at(-1)?.mute();
      wired.timer.advance(100);
    }
    expect(wired.hosts).toHaveLength(5);
    wired.supervisor.stop();
  });

  it("a pong starts the silent minute over (guards a busy host killed for silences that add up)", () => {
    const wired = wire(() => createGroundTruthClassifier(labels));
    const beats = (count: number) => {
      for (let beat = 0; beat < count; beat += 1) wired.timer.advance(5_000);
    };
    wired.hosts[0]?.mute();
    beats(11);
    wired.hosts[0]?.unmute();
    beats(1);
    wired.hosts[0]?.mute();
    beats(11);
    wired.timer.advance(500);
    expect(wired.hosts).toHaveLength(1);
    wired.supervisor.stop();
  });

  it("a host that answered and stayed up clears the earlier failures (guards rare crashes adding up until the models are given up on)", () => {
    const wired = wire(() => createGroundTruthClassifier(labels));
    const crash = (times: number) => {
      for (let time = 0; time < times; time += 1) {
        wired.hosts.at(-1)?.kill();
        wired.timer.advance(15_000);
      }
    };
    crash(4);
    wired.timer.advance(5_000);
    wired.timer.advance(30_000);
    crash(4);
    expect(wired.hosts).toHaveLength(9);
    crash(1);
    expect(wired.hosts).toHaveLength(9);
    wired.supervisor.stop();
  });

  it("a crash-looping host is restarted with a growing delay (guards a fork storm)", () => {
    const wired = wire(() => createGroundTruthClassifier(labels));
    wired.hosts[0]?.kill();
    wired.timer.advance(499);
    expect(wired.hosts).toHaveLength(1);
    wired.timer.advance(1);
    expect(wired.hosts).toHaveLength(2);
    wired.hosts[1]?.kill();
    wired.timer.advance(999);
    expect(wired.hosts).toHaveLength(2);
    wired.timer.advance(1);
    expect(wired.hosts).toHaveLength(3);
    wired.supervisor.stop();
  });

  it("stopping the supervisor kills the host and never restarts it (guards an orphaned model process after the window closes)", () => {
    const wired = wire(() => createGroundTruthClassifier(labels));
    wired.supervisor.stop();
    wired.timer.advance(60_000);
    expect(wired.hosts).toHaveLength(1);
  });

  it("a request with no host to answer fails as AiUnavailable after the wait (guards a scan hanging forever)", async () => {
    const timer = createFakeTimer();
    const client = createModelHostClient({ timer, waitMs: 1_000 });
    const result = client.classifier.classify([], {
      aborted: false,
      addEventListener() {},
      removeEventListener() {},
    });
    timer.advance(1_000);
    expect(await result).toEqual({ ok: false, error: expect.any(AiUnavailable) });
  });

  const connect = (engine: Partial<ModelHostEngine>) => {
    const timer = createFakeTimer();
    const client = createModelHostClient({ timer });
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    serveModelHost(
      fromDomPort(port2),
      { llm: createFakeLlmProvider(), embedder: createFakeEmbedder(), ...engine },
      timer,
    );
    client.attach(fromDomPort(port1));
    const close = () => {
      port1.close();
      port2.close();
    };
    return { timer, client, close };
  };
  const delivered = () => new Promise((resolve) => setTimeout(resolve, 20));
  const live = () => createCancelSource().signal;

  it("a request never answered fails after three minutes although others are answered, and is cancelled there (guards a scan reading forever)", async () => {
    let cancelled = false;
    const { timer, client, close } = connect({
      classifier: {
        classify: (messages, signal) =>
          messages.length > 1
            ? new Promise(() => signal.addEventListener("abort", () => (cancelled = true)))
            : Promise.resolve({ ok: true, value: [] }),
      },
    });
    let settled: unknown;
    void client.classifier
      .classify([makeMessage(1), makeMessage(2)], live())
      .then((result) => (settled = result));
    timer.advance(179_999);
    await client.classifier.classify([makeMessage(3)], live());
    expect(settled).toBeUndefined();
    timer.advance(1);
    await vi.waitFor(() =>
      expect(settled).toEqual({ ok: false, error: expect.any(AiUnavailable) }),
    );
    await vi.waitFor(() => expect(cancelled).toBe(true));
    close();
  });

  it("a slow classification that keeps working is never cut off (guards a slow machine failing its scan)", async () => {
    const releases: (() => void)[] = [];
    const truth = createGroundTruthClassifier(labels);
    const { timer, client, close } = connect({
      classifier: {
        classify: async (messages, signal) => {
          await new Promise<void>((resolve) => releases.push(resolve));
          return truth.classify(messages, signal);
        },
      },
    });
    const messages = Array.from({ length: 40 }, (_, n) => makeMessage(n));
    const result = client.classifier.classify(messages, live());
    for (let part = 0; part < 3; part += 1) {
      await vi.waitFor(() => expect(releases).toHaveLength(part + 1));
      await delivered();
      timer.advance(170_000);
      releases[part]?.();
    }
    expect(await result).toMatchObject({ ok: true });
    close();
  });

  it("a long completion is kept alive by the model process itself (guards a slow answer read as none)", async () => {
    let release = () => {};
    const { timer, client, close } = connect({
      llm: {
        ...createFakeLlmProvider(),
        complete: () =>
          new Promise((resolve) => (release = () => resolve({ ok: true, value: "done" }))),
      },
    });
    const result = client.llm.complete({ prompt: "hi" }, live());
    await delivered();
    for (let beat = 0; beat < 20; beat += 1) {
      timer.advance(30_000);
      await delivered();
    }
    release();
    expect(await result).toEqual({ ok: true, value: "done" });
    close();
  });

  it("a malformed request is dropped and the host stays up (guards a bad message killing the model host)", async () => {
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    serveModelHost(fromDomPort(port2), undefined);
    const replies: unknown[] = [];
    port1.onmessage = (event) => replies.push(event.data);
    port1.postMessage({ id: 1, method: "classify", messages: "not a list" });
    port1.postMessage({ id: 2, method: "complete", prompt: "hi" });
    await vi.waitFor(() => expect(replies).toEqual([{ id: 2, ok: false, error: "unavailable" }]));
    port1.close();
    port2.close();
  });

  it("after repeated start failures the supervisor gives up and the worker sees the model as unavailable (guards an endless fork loop and a scan waiting forever)", async () => {
    const timer = createFakeTimer();
    const client = createModelHostClient({ timer });
    const factory = createFakeHostFactory(() => createGroundTruthClassifier(labels));
    const toWorker: unknown[] = [];
    const supervisor = superviseModelHost({
      fork: factory.fork,
      worker: {
        postMessage: (message) => {
          toWorker.push(message);
          if ((message as { type: string }).type === "model-host-unavailable")
            client.markUnavailable();
        },
      },
      createChannel: () => new MessageChannel() as never,
      timer,
      logger: silent,
      maxConsecutiveFailures: 3,
    });
    const waiting = client.classifier.classify([], {
      aborted: false,
      addEventListener() {},
      removeEventListener() {},
    });
    for (let i = 0; i < 3; i++) {
      factory.hosts[i]?.kill();
      timer.advance(15_000);
    }
    expect(factory.hosts).toHaveLength(3);
    expect(toWorker).toContainEqual({ type: "model-host-unavailable" });
    expect(await waiting).toEqual({ ok: false, error: expect.any(AiUnavailable) });
    supervisor.stop();
  });

  it("an engine that throws gets an unavailable answer and the host keeps serving (guards one bad request killing the model host)", async () => {
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    let calls = 0;
    serveModelHost(fromDomPort(port2), {
      classifier: {
        classify: async () => {
          calls += 1;
          if (calls === 1) throw new Error("boom");
          return { ok: true, value: [] };
        },
      },
      llm: createFakeLlmProvider(),
      embedder: createFakeEmbedder(),
    });
    const replies: unknown[] = [];
    port1.onmessage = (event) => replies.push(event.data);
    port1.postMessage({ id: 1, method: "classify", messages: [] });
    port1.postMessage({ id: 2, method: "classify", messages: [] });
    await vi.waitFor(() =>
      expect(replies).toEqual([
        { id: 1, ok: false, error: "unavailable" },
        { id: 2, ok: true, result: [] },
      ]),
    );
    port1.close();
    port2.close();
  });

  it("clearing the cache reaches the engine behind the host (guards mail-derived answers staying in the host after account removal or lock)", async () => {
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    let cleared = 0;
    serveModelHost(fromDomPort(port2), {
      classifier: createGroundTruthClassifier(labels),
      llm: createFakeLlmProvider(),
      embedder: createFakeEmbedder(),
      clearCache: () => {
        cleared += 1;
      },
    });
    const client = createModelHostClient({ timer: createFakeTimer() });
    client.attach(fromDomPort(port1));

    await client.clearCache();

    expect(cleared).toBe(1);
    port1.close();
    port2.close();
  });

  // Guards: AbortSignal listener leaks on long-lived signals after requests settle.
  it("removes its abort listener when a request settles", async () => {
    const { client, close } = connect({});
    const listeners = new Set<() => void>();
    const signal = {
      aborted: false,
      addEventListener: (_type: "abort", fn: () => void) => {
        listeners.add(fn);
      },
      removeEventListener: (_type: "abort", fn: () => void) => {
        listeners.delete(fn);
      },
    };
    const result = await client.llm.complete({ prompt: "hi" }, signal);
    expect(result.ok).toBe(true);
    expect(listeners.size).toBe(0);
    close();
  });
});
