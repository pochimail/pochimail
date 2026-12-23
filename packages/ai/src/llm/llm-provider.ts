import { AiInvalidOutput, AiUnavailable } from "@pochimail/classification/errors";
import type { AiError, LlmRequest } from "@pochimail/classification/ports/classifier";
import type { JsonLlmProvider } from "@pochimail/classification/ports/json-llm";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { createLimiter } from "../limiter.ts";
import { parseJsonOutput } from "./json-output.ts";
import { toJsonSchema } from "./json-schema.ts";
import {
  type Generation,
  type JsonSchema,
  type LlmRuntime,
  type LoadedLlm,
  RequestRejected,
} from "./llm-runtime.ts";

export interface LlmProviderOptions {
  runtime: LlmRuntime;
  modelPath: () => Promise<string | undefined>;
  concurrency?: number;
  idleMs?: number;
  timeoutMs?: number;
}

export interface LocalLlm extends JsonLlmProvider {
  unload(): Promise<boolean>;
}

const DEFAULT_MAX_TOKENS = 256;
const ABORT_GRACE_MS = 5000;
const HUNG = Symbol("hung");

const toGeneration = (request: LlmRequest, jsonSchema: JsonSchema | undefined): Generation => ({
  prompt: request.prompt,
  maxTokens: request.maxTokens ?? DEFAULT_MAX_TOKENS,
  ...(request.system === undefined ? {} : { system: request.system }),
  ...(jsonSchema === undefined ? {} : { jsonSchema }),
});

const decode = async (
  model: LoadedLlm,
  generation: Generation,
  signal: CancelSignal,
  timeoutMs: number,
): Promise<{ text: string; timedOut: boolean; hung: boolean }> => {
  const controller = new AbortController();
  const stop = (): void => controller.abort();
  let timedOut = false;
  let graceTimer: ReturnType<typeof setTimeout> | undefined;
  const deadline = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const grace = new Promise<typeof HUNG>((resolve) => {
    controller.signal.addEventListener(
      "abort",
      () => {
        graceTimer = setTimeout(() => resolve(HUNG), ABORT_GRACE_MS);
      },
      { once: true },
    );
  });
  signal.addEventListener("abort", stop, { once: true });
  try {
    const running = model.generate(generation, controller.signal);
    running.catch(() => {});
    const text = await Promise.race([running, grace]);
    return text === HUNG ? { text: "", timedOut, hung: true } : { text, timedOut, hung: false };
  } finally {
    clearTimeout(deadline);
    clearTimeout(graceTimer);
    signal.removeEventListener("abort", stop);
  }
};

export const createLlmProvider = (options: LlmProviderOptions): LocalLlm => {
  const concurrency = options.concurrency ?? 1;
  const idleMs = options.idleMs ?? 300_000;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const limiter = createLimiter(concurrency);
  let loaded: Promise<LoadedLlm | undefined> | undefined;
  let disposing: Promise<void> = Promise.resolve();
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  const load = (): Promise<LoadedLlm | undefined> => {
    if (loaded !== undefined) return loaded;
    const started: Promise<LoadedLlm | undefined> = (async () => {
      await disposing;
      const path = await options.modelPath();
      if (path === undefined) return undefined;
      try {
        return await options.runtime.load(path, concurrency);
      } catch {
        return undefined;
      }
    })().then((model) => {
      if (model === undefined && loaded === started) loaded = undefined;
      return model;
    });
    loaded = started;
    return started;
  };
  const discard = (): Promise<void> => {
    const previous = loaded;
    loaded = undefined;
    const freed = (async () => {
      try {
        await (await previous)?.dispose();
      } catch {}
    })();
    disposing = Promise.all([disposing, freed]).then(() => undefined);
    return freed;
  };
  const unload = async (): Promise<boolean> => {
    if (limiter.pending > 0) return false;
    await discard();
    return true;
  };
  const armIdle = (): void => {
    idleTimer = setTimeout(() => void unload(), idleMs);
    idleTimer.unref();
  };

  const failed = (error: unknown, signal: CancelSignal): Result<string, AiError> => {
    if (signal.aborted) return err(new Cancelled());
    if (!(error instanceof RequestRejected)) void discard();
    return err(new AiUnavailable());
  };
  const attempt = async (
    request: LlmRequest,
    jsonSchema: JsonSchema | undefined,
    signal: CancelSignal,
  ): AsyncResult<string, AiError> => {
    const model = await load();
    if (signal.aborted) return err(new Cancelled());
    if (model === undefined) return err(new AiUnavailable());
    try {
      const { text, timedOut, hung } = await decode(
        model,
        toGeneration(request, jsonSchema),
        signal,
        timeoutMs,
      );
      if (hung) void discard();
      if (signal.aborted) return err(new Cancelled());
      return timedOut || hung ? err(new AiUnavailable()) : ok(text);
    } catch (error) {
      return failed(error, signal);
    }
  };
  const generate = (
    request: LlmRequest,
    jsonSchema: JsonSchema | undefined,
    signal: CancelSignal,
  ): AsyncResult<string, AiError> =>
    limiter
      .run(signal, async () => {
        clearTimeout(idleTimer);
        try {
          return await attempt(request, jsonSchema, signal);
        } finally {
          if (limiter.pending === 1) armIdle();
        }
      })
      .then((ran) => (ran.ok ? ran.value : ran));

  return {
    unload,
    complete: (request, signal) => generate(request, undefined, signal),
    async completeJson(request, signal) {
      const jsonSchema = toJsonSchema(request.schema);
      const answered = await generate(request, jsonSchema, signal);
      if (!answered.ok) return answered;
      const parsed = request.schema.safeParse(parseJsonOutput(answered.value, jsonSchema));
      return parsed.success ? ok(parsed.data) : err(new AiInvalidOutput());
    },
  };
};
