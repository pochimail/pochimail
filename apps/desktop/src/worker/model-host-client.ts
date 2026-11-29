import { toJsonSchema } from "@pochimail/ai/llm/json-schema";
import { AiInvalidOutput, AiUnavailable } from "@pochimail/classification/errors";
import type {
  AiError,
  Classification,
  Classifier,
  Embedder,
} from "@pochimail/classification/ports/classifier";
import type { JsonLlmProvider } from "@pochimail/classification/ports/json-llm";
import { type AsyncResult, type CancelSignal, createCancelSource } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { z } from "zod";
import type { Transport } from "../shared/ipc/transport.ts";
import {
  classificationsSchema,
  completionSchema,
  embeddingsSchema,
  type HostRequest,
  hostResponseSchema,
} from "../shared/model-host-protocol.ts";
import {
  type ModelsStatus,
  modelsStatusSchema,
  UNAVAILABLE_STATUS,
} from "../shared/models-status.ts";

type Method = Exclude<HostRequest["method"], "cancel">;
type Body<M extends Method> = Omit<Extract<HostRequest, { method: M }>, "id" | "method">;
type Pending = {
  readonly request: HostRequest;
  readonly settle: (result: ReturnType<typeof parse> | { ok: false; error: AiError }) => void;
  /** Cancels the "no host" deadline while the request sits on a live port. */
  cancelDeadline: (() => void) | undefined;
  /** The host has been sent the request, so a cancel must reach it too. */
  sent: boolean;
};

const parse = (data: unknown) => hostResponseSchema.safeParse(data);

export interface ModelsControl {
  status(): Promise<ModelsStatus>;
  /** `choice`: the generative model the person picked, if any. */
  start(choice?: string): Promise<void>;
  retry(): Promise<void>;
  /** False when the host refused: the tier may not run that model. */
  select(modelId: string | null): Promise<boolean>;
  verify(): Promise<void>;
  remove(modelId: string): Promise<void>;
  /** Called after a restarted host has been told to carry on (the status may have changed under the screens). */
  onRestart(listener: () => void): void;
}

export interface ModelHostClient {
  readonly classifier: Classifier;
  readonly llm: JsonLlmProvider;
  readonly embedder: Embedder;
  /**
   * Main hands the worker a fresh port every time the host (re)starts. Requests that were waiting or in flight on the
   * previous port are sent again on this one, so a host crash is invisible to the scan (ADR 0002).
   */
  attach(transport: Transport): void;
  /** The first-launch model download. `status` answers `unavailable` when there is no host. */
  readonly models: ModelsControl;
  /** Tells the host to forget what it remembers of mail; resolves once it did, or at once if there is no host. */
  clearCache(): Promise<void>;
  /** Main stopped restarting the host: fail what waits, and every request until a new port arrives. */
  markUnavailable(): void;
}

/**
 * Worker side of the model host link. While no host is connected a request waits up to `waitMs` (a restart takes
 * seconds) and then fails as `AiUnavailable`, which the scan pipeline already treats as retryable.
 */
export const createModelHostClient = (options: {
  timer: Timer;
  waitMs?: number;
  embedderDimensions?: number;
}): ModelHostClient => {
  const waitMs = options.waitMs ?? 30_000;
  const pending = new Map<number, Pending>();
  let transport: Transport | undefined;
  let unavailable = false;
  let nextId = 0;
  let attachments = 0;
  /** What the person asked of the models; a restarted host has forgotten it and is told again. */
  let wanted = false;
  let choice: string | undefined;
  const restartListeners: (() => void)[] = [];
  const startBody = () => (choice === undefined ? {} : { choice });

  const send = (entry: Pending): void => {
    entry.cancelDeadline?.();
    entry.cancelDeadline = undefined;
    try {
      transport?.post(entry.request);
      entry.sent = transport !== undefined;
    } catch {
      // The port just closed; the close handler below puts the request back to waiting.
    }
  };
  const armDeadline = (id: number, entry: Pending): void => {
    entry.cancelDeadline = options.timer.set(() => {
      pending.delete(id);
      entry.settle({ ok: false, error: new AiUnavailable() });
    }, waitMs);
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
      const entry: Pending = {
        request: { id, method, ...body } as unknown as HostRequest,
        settle: resolve,
        cancelDeadline: undefined,
        sent: false,
      };
      pending.set(id, entry);
      const onAbort = (): void => {
        if (pending.delete(id)) {
          entry.cancelDeadline?.();
          // The host stops generating or embedding, freeing the model for the next request.
          if (entry.sent) transport?.post({ id, method: "cancel" } satisfies HostRequest);
          resolve({ ok: false, error: new Cancelled() });
        }
      };
      signal.addEventListener("abort", onAbort, { once: true });
      if (transport) send(entry);
      else armDeadline(id, entry);
    });

  const hostError = (
    name: "unavailable" | "cancelled" | "invalid_output",
    invalid: (() => AiInvalidOutput) | undefined,
  ): AiError | AiInvalidOutput => {
    if (name === "cancelled") return new Cancelled();
    return name === "invalid_output" && invalid ? invalid() : new AiUnavailable();
  };

  /** `invalid` is what the host's `invalid_output` becomes: only a structured request can get one. */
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
        // Deleting what is in use leaves nothing to run: a restart must not download it again by itself.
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
        if (transport !== next) return;
        const response = parse(data);
        if (!response.success) return;
        const entry = pending.get(response.data.id);
        if (!entry) return;
        pending.delete(response.data.id);
        entry.settle(response);
      });
      next.onClose(() => {
        if (transport !== next) return;
        transport = undefined;
        for (const [id, entry] of pending) armDeadline(id, entry);
      });
      for (const entry of pending.values()) send(entry);
      // A host that crashed (for example in the accelerator probe) comes back with no download running: tell it again.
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
