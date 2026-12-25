import { carryJsonSchema } from "@pochimail/ai/llm/json-schema";
import type { Classifier, Embedder } from "@pochimail/classification/ports/classifier";
import type { JsonLlmProvider } from "@pochimail/classification/ports/json-llm";
import { type CancelSignal, callIsolated, createCancelSource } from "@pochimail/kernel/common";
import { ok, type Result } from "@pochimail/kernel/result";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { causeName } from "#shared/cause-name.ts";
import type { Transport } from "#shared/ipc/transport.ts";
import {
  type HostRequest,
  type HostResponse,
  hostRequestSchema,
} from "#shared/model-host-protocol.ts";
import { UNAVAILABLE_STATUS } from "#shared/models-status.ts";
import { log } from "./log.ts";
import type { ModelProvisioner } from "./provisioner.ts";

export interface ModelHostEngine {
  readonly classifier?: Classifier;
  readonly llm: JsonLlmProvider;
  readonly embedder: Embedder;
  readonly clearCache?: () => void;
  readonly models?: ModelProvisioner;
}

type Work = Exclude<HostRequest, { method: "cancel" }>;

const PART_SIZE = 16;
const HEARTBEAT_MS = 30_000;

const systemTimer: Timer = {
  set: (fn, ms) => {
    const handle = setTimeout(fn, ms);
    return () => clearTimeout(handle);
  },
};

const inParts = async <T, R, E>(
  items: readonly T[],
  work: (part: T[]) => Promise<Result<readonly R[], E>>,
  progress: () => void,
): Promise<Result<R[], E>> => {
  const all: R[] = [];
  for (let from = 0; ; ) {
    const done = await work(items.slice(from, from + PART_SIZE));
    if (!done.ok) return done;
    all.push(...done.value);
    from += PART_SIZE;
    if (from >= items.length) return ok(all);
    progress();
  }
};

const beating = async <T>(work: Promise<T>, progress: () => void, timer: Timer): Promise<T> => {
  let stop = (): void => {};
  const next = (): void => {
    stop = timer.set(() => {
      progress();
      next();
    }, HEARTBEAT_MS);
  };
  next();
  try {
    return await work;
  } finally {
    stop();
  }
};

const errorName = (code: string): Extract<HostResponse, { ok: false }>["error"] => {
  if (code === "operation.cancelled") return "cancelled";
  return code === "ai.invalid_output" ? "invalid_output" : "unavailable";
};
const failure = (id: number, error: { code: string }): HostResponse => ({
  id,
  ok: false,
  error: errorName(error.code),
});
const answer = <T>(
  id: number,
  done: Result<T, { code: string }>,
  pick: (value: T) => unknown = (value) => value,
): HostResponse => (done.ok ? { id, ok: true, result: pick(done.value) } : failure(id, done.error));

const generate = (
  message: Extract<Work, { method: "complete" | "completeJson" }>,
  { llm }: ModelHostEngine,
  signal: CancelSignal,
) => {
  const request = {
    prompt: message.prompt,
    ...(message.system === undefined ? {} : { system: message.system }),
    ...(message.maxTokens === undefined ? {} : { maxTokens: message.maxTokens }),
  };
  return message.method === "complete"
    ? llm.complete(request, signal)
    : llm.completeJson({ ...request, schema: carryJsonSchema(message.jsonSchema) }, signal);
};

const run = async (
  message: Work,
  engine: ModelHostEngine | undefined,
  signal: CancelSignal,
  progress: () => void,
  timer: Timer,
): Promise<HostResponse> => {
  if (engine === undefined) return failure(message.id, { code: "ai.unavailable" });
  switch (message.method) {
    case "classify": {
      const { classifier } = engine;
      if (classifier === undefined) return failure(message.id, { code: "ai.unavailable" });
      return answer(
        message.id,
        await inParts(message.messages, (part) => classifier.classify(part, signal), progress),
      );
    }
    case "complete":
    case "completeJson":
      return answer(message.id, await beating(generate(message, engine, signal), progress, timer));
    case "embed":
      return answer(
        message.id,
        await inParts(message.texts, (part) => engine.embedder.embed(part, signal), progress),
        (vectors) => vectors.map((v) => [...v]),
      );
    case "models-status":
      return {
        id: message.id,
        ok: true,
        result: engine.models
          ? { ...engine.models.status(), models: await engine.models.listing() }
          : UNAVAILABLE_STATUS,
      };
    case "models-start":
      engine.models?.start(message.choice);
      return { id: message.id, ok: true, result: null };
    case "models-select":
      return { id: message.id, ok: true, result: engine.models?.select(message.modelId) ?? false };
    case "models-verify":
      engine.models?.verify();
      return { id: message.id, ok: true, result: null };
    case "models-delete":
      return {
        id: message.id,
        ok: true,
        result: (await engine.models?.remove(message.modelId)) ?? false,
      };
    case "models-retry":
      engine.models?.retry();
      return { id: message.id, ok: true, result: null };
    case "clear-cache":
      engine.clearCache?.();
      return { id: message.id, ok: true, result: null };
  }
};

export const serveModelHost = (
  transport: Transport,
  engine: ModelHostEngine | undefined,
  timer: Timer = systemTimer,
): void => {
  const running = new Map<number, () => void>();
  const respond = (response: HostResponse | { id: number; progress: true }): void => {
    callIsolated(() => transport.post(response));
  };
  transport.onMessage((data) => {
    const request = hostRequestSchema.safeParse(data);
    if (!request.success) return;
    const message = request.data;
    if (message.method === "cancel") {
      running.get(message.id)?.();
      return;
    }
    const cancel = createCancelSource();
    running.set(message.id, cancel.abort);
    const progress = (): void => respond({ id: message.id, progress: true });
    void run(message, engine, cancel.signal, progress, timer)
      .catch((cause: unknown) => {
        log.error(`model request failed (${causeName(cause)})`);
        return failure(message.id, { code: "ai.unavailable" });
      })
      .then(respond)
      .finally(() => running.delete(message.id));
  });
};
