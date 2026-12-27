import { toJsonSchema } from "@pochimail/ai/llm/json-schema";
import { AiInvalidOutput, AiUnavailable } from "@pochimail/classification/errors";
import type {
  AiError,
  Classification,
  Classifier,
  Embedder,
} from "@pochimail/classification/ports/classifier";
import type { JsonLlmProvider } from "@pochimail/classification/ports/json-llm";
import {
  type AsyncResult,
  type CancelSignal,
  callIsolated,
  createCancelSource,
} from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { z } from "zod";
import type { Transport } from "#shared/ipc/transport.ts";
import {
  classificationsSchema,
  completionSchema,
  embeddingsSchema,
  type HostRequest,
  hostProgressSchema,
  hostResponseSchema,
} from "#shared/model-host-protocol.ts";
import {
  type ModelsStatus,
  modelsStatusSchema,
  UNAVAILABLE_STATUS,
} from "#shared/models-status.ts";

type Method = Exclude<HostRequest["method"], "cancel">;
type Body<M extends Method> = Omit<Extract<HostRequest, { method: M }>, "id" | "method">;
type Pending = {
  readonly request: HostRequest;
  readonly settle: (result: ReturnType<typeof parse> | { ok: false; error: AiError }) => void;
  cancelDeadline: (() => void) | undefined;
  sent: boolean;
};

const parse = (data: unknown) => hostResponseSchema.safeParse(data);

export interface ModelsControl {
  status(): Promise<ModelsStatus>;
  start(choice?: string): Promise<void>;
  retry(): Promise<void>;
  select(modelId: string | null): Promise<boolean>;
  verify(): Promise<void>;
  remove(modelId: string): Promise<void>;
  onRestart(listener: () => void): void;
}

interface ModelHostClient {
  readonly classifier: Classifier;
  readonly llm: JsonLlmProvider;
  readonly embedder: Embedder;
  attach(transport: Transport): void;
  readonly models: ModelsControl;
  clearCache(): Promise<void>;
  markUnavailable(): void;
}

export const createModelHostClient = (options: {
  timer: Timer;
  waitMs?: number;
  silenceMs?: number;
  embedderDimensions?: number;
}): ModelHostClient => {
  const waitMs = options.waitMs ?? 30_000;
  const silenceMs = options.silenceMs ?? 180_000;
  const pending = new Map<number, Pending>();
  let transport: Transport | undefined;
  let unavailable = false;
  let nextId = 0;
  let attachments = 0;
  let wanted = false;
  let choice: string | undefined;
  const restartListeners: (() => void)[] = [];
  const startBody = () => (choice === undefined ? {} : { choice });
  const armDeadline = (id: number, entry: Pending, ms: number): void => {
    entry.cancelDeadline?.();
    entry.cancelDeadline = options.timer.set(() => {
      pending.delete(id);
      if (entry.sent)
        callIsolated(() => transport?.post({ id, method: "cancel" } satisfies HostRequest));
      entry.settle({ ok: false, error: new AiUnavailable() });
    }, ms);
  };
  const send = (entry: Pending): void => {
    entry.cancelDeadline?.();
    entry.cancelDeadline = undefined;
    callIsolated(() => {
      transport?.post(entry.request);
      entry.sent = transport !== undefined;
    });
    if (entry.sent) armDeadline(entry.request.id, entry, silenceMs);
  };

  const receive = (data: unknown): void => {
    const progress = hostProgressSchema.safeParse(data);
    if (progress.success) {
      const running = pending.get(progress.data.id);
      if (running) armDeadline(progress.data.id, running, silenceMs);
      return;
    }
    const response = parse(data);
    if (!response.success) return;
    const entry = pending.get(response.data.id);
    if (!entry) return;
    entry.cancelDeadline?.();
    pending.delete(response.data.id);
    entry.settle(response);
  };

  const call = <M extends Method>(
    method: M,
    body: Body<M>,
    signal: CancelSignal,
  ): Promise<ReturnType<typeof parse> | { ok: false; error: AiError }> =>
    new Promise((resolve) => {
      if (signal.aborted) return resolve({ ok: false, error: new Cancelled() });
      if (unavailable && !transport) return resolve({ ok: false, error: new AiUnavailable() });
      const id = nextId++;
      const onAbort = (): void => {
        if (pending.delete(id)) {
          entry.cancelDeadline?.();
          if (entry.sent)
            callIsolated(() => transport?.post({ id, method: "cancel" } satisfies HostRequest));
          entry.settle({ ok: false, error: new Cancelled() });
        }
      };
      const entry: Pending = {
        request: { id, method, ...body } as unknown as HostRequest,
        settle: (value) => {
          signal.removeEventListener("abort", onAbort);
          resolve(value);
        },
        cancelDeadline: undefined,
        sent: false,
      };
      pending.set(id, entry);
      signal.addEventListener("abort", onAbort, { once: true });
      if (transport) send(entry);
      else armDeadline(id, entry, waitMs);
    });

  const hostError = (
    name: "unavailable" | "cancelled" | "invalid_output",
    invalid: (() => AiInvalidOutput) | undefined,
  ): AiError | AiInvalidOutput => {
    if (name === "cancelled") return new Cancelled();
    return name === "invalid_output" && invalid ? invalid() : new AiUnavailable();
  };

  const asResult = async <T, E extends AiError | AiInvalidOutput = AiError>(
    reply: Promise<ReturnType<typeof parse> | { ok: false; error: AiError }>,
    schema: z.ZodType<T>,
    invalid?: () => E,
  ): AsyncResult<T, AiError | E> => {
    const answer = await reply;
    if ("error" in answer && !("success" in answer)) return err(answer.error);
    if (!("success" in answer) || !answer.success) return err(new AiUnavailable());
    const value = answer.data;
    if (!value.ok) return err(hostError(value.error, invalid));
    const picked = schema.safeParse(value.result);
    return picked.success ? ok(picked.data) : err(new AiUnavailable());
  };

  const completeJson: JsonLlmProvider["completeJson"] = async (request, signal) => {
    const reply = await asResult(
      call(
        "completeJson",
        {
          prompt: request.prompt,
          jsonSchema: toJsonSchema(request.schema),
          ...(request.system === undefined ? {} : { system: request.system }),
          ...(request.maxTokens === undefined ? {} : { maxTokens: request.maxTokens }),
        },
        signal,
      ),
      z.unknown(),
      () => new AiInvalidOutput(),
    );
    if (!reply.ok) return reply;
    const parsed = request.schema.safeParse(reply.value);
    return parsed.success ? ok(parsed.data) : err(new AiInvalidOutput());
  };

  const never = createCancelSource().signal;
  return {
    clearCache: async () => {
      await call("clear-cache", {}, never);
    },
    models: {
      status: async () => {
        const answer = await asResult(call("models-status", {}, never), modelsStatusSchema);
        return answer.ok ? answer.value : UNAVAILABLE_STATUS;
      },
      start: async (picked) => {
        choice = picked;
        wanted = true;
        await call("models-start", startBody(), never);
      },
      retry: async () => {
        wanted = true;
        await call("models-retry", {}, never);
      },
      select: async (modelId) => {
        const answer = await asResult(call("models-select", { modelId }, never), z.boolean());
        if (answer.ok && answer.value) choice = modelId ?? undefined;
        return answer.ok && answer.value;
      },
      verify: async () => void (await call("models-verify", {}, never)),
      remove: async (modelId) => {
        const answer = await asResult(call("models-delete", { modelId }, never), z.boolean());
        if (answer.ok && answer.value) wanted = false;
      },
      onRestart: (listener) => void restartListeners.push(listener),
    },
    markUnavailable() {
      unavailable = true;
      for (const [id, entry] of pending) {
        entry.cancelDeadline?.();
        pending.delete(id);
        entry.settle({ ok: false, error: new AiUnavailable() });
      }
    },
    attach(next) {
      unavailable = false;
      transport = next;
      next.onMessage((data) => {
        if (transport === next) receive(data);
      });
      next.onClose(() => {
        if (transport !== next) return;
        transport = undefined;
        for (const [id, entry] of pending) {
          entry.sent = false;
          armDeadline(id, entry, waitMs);
        }
      });
      for (const entry of pending.values()) send(entry);
      if (attachments++ === 0) return;
      if (wanted) void call("models-start", startBody(), never);
      for (const listener of restartListeners) listener();
    },
    classifier: {
      classify: (messages, signal) =>
        asResult(call("classify", { messages: [...messages] }, signal), classificationsSchema).then(
          (answer) =>
            answer.ok
              ? ok(
                  answer.value.map(
                    (c) => ({ ...c, messageId: c.messageId as MessageId }) as Classification,
                  ),
                )
              : answer,
        ),
    },
    llm: {
      complete: (request, signal) =>
        asResult(
          call(
            "complete",
            {
              prompt: request.prompt,
              ...(request.system === undefined ? {} : { system: request.system }),
              ...(request.maxTokens === undefined ? {} : { maxTokens: request.maxTokens }),
            },
            signal,
          ),
          completionSchema,
        ),
      completeJson,
    },
    embedder: {
      dimensions: options.embedderDimensions ?? 8,
      embed: (texts, signal) =>
        asResult(call("embed", { texts: [...texts] }, signal), embeddingsSchema).then((answer) =>
          answer.ok ? ok(answer.value.map((v) => Float32Array.from(v))) : answer,
        ),
    },
  };
};
