import { callIsolated } from "@pochimail/kernel/common";
import {
  CONNECT_CALL_TIMEOUT_MS,
  type EventOf,
  type InputOf,
  type OutputOf,
  type ProcedureName,
  procedureSchemas,
  type SubInputOf,
  type SubscriptionName,
  subscriptionSchemas,
} from "./contract.ts";
import { type ClientMessage, RpcError, serverMessageSchema } from "./protocol.ts";
import type { Transport } from "./transport.ts";

type Pending = {
  resolve: (output: unknown) => void;
  reject: (error: RpcError) => void;
  timer: ReturnType<typeof setTimeout>;
};
const PROVIDER_CALL_TIMEOUT_MS = 10 * 60_000;
const LONG_TIMEOUTS: Partial<Record<ProcedureName, number>> = {
  "accounts.connect": CONNECT_CALL_TIMEOUT_MS,
  "accounts.reconnect": CONNECT_CALL_TIMEOUT_MS,
  "documents.save": CONNECT_CALL_TIMEOUT_MS,
  "documents.chooseFolder": CONNECT_CALL_TIMEOUT_MS,
  "accounts.remove": PROVIDER_CALL_TIMEOUT_MS,
  "cleanup.apply": PROVIDER_CALL_TIMEOUT_MS,
  "cleanup.undo": PROVIDER_CALL_TIMEOUT_MS,
  "documents.index": PROVIDER_CALL_TIMEOUT_MS,
  "review.indexSenders": PROVIDER_CALL_TIMEOUT_MS,
  "sync.now": PROVIDER_CALL_TIMEOUT_MS,
  // Waits for a sync under way to end.
  "reading.start": PROVIDER_CALL_TIMEOUT_MS,
};
const MOVE_CHECKS_MAX = (6 * 60 * 60_000) / PROVIDER_CALL_TIMEOUT_MS;
const WAITS_WHILE_WORKER_ANSWERS: ReadonlySet<ProcedureName> = new Set([
  "cleanup.apply",
  "cleanup.undo",
]);
type Listener = {
  topic: SubscriptionName;
  onEvent: (event: never) => void;
  onError: ((error: RpcError) => void) | undefined;
};

export const createRpcClient = (transport: Transport, options: { timeoutMs?: number } = {}) => {
  const timeoutMs = options.timeoutMs ?? 5000;
  let nextId = 0;
  let closed = false;
  const pending = new Map<number, Pending>();
  const listeners = new Map<number, Listener>();
  const post = (message: ClientMessage): void => {
    try {
      transport.post(message);
    } catch {
      shutdown();
      throw new RpcError("CLOSED", "worker connection closed");
    }
  };

  const shutdown = (): void => {
    if (closed) return;
    closed = true;
    for (const [id, entry] of pending) {
      clearTimeout(entry.timer);
      entry.reject(new RpcError("CLOSED", "worker connection closed"));
      pending.delete(id);
    }
    for (const listener of listeners.values())
      listener.onError?.(new RpcError("CLOSED", "worker connection closed"));
    listeners.clear();
  };
  transport.onClose(shutdown);

  transport.onMessage((data) => {
    const message = serverMessageSchema.safeParse(data);
    if (!message.success) return;
    const value = message.data;
    if (value.kind === "result" || value.kind === "failure") {
      const entry = pending.get(value.id);
      if (entry === undefined) return;
      pending.delete(value.id);
      clearTimeout(entry.timer);
      if (value.kind === "result") entry.resolve(value.output);
      else entry.reject(new RpcError(value.error.code, value.error.message));
    } else if (value.kind === "batch") {
      try {
        for (const event of value.events) {
          const listener = listeners.get(event.sub);
          if (listener === undefined) continue;
          const checked = subscriptionSchemas(listener.topic)?.event.safeParse(event.data);
          if (checked?.success) {
            try {
              listener.onEvent(checked.data as never);
            } catch {
              listener.onError?.(
                new RpcError("HANDLER_FAILED", `listener for ${listener.topic} threw`),
              );
            }
          } else
            listener.onError?.(new RpcError("BAD_OUTPUT", `invalid event on ${listener.topic}`));
        }
      } finally {
        if (!closed) {
          callIsolated(() => post({ kind: "ack" }));
        }
      }
    } else {
      listeners.get(value.sub)?.onError?.(new RpcError(value.error.code, value.error.message));
      listeners.delete(value.sub);
    }
  });

  const deadline = (
    name: ProcedureName,
    id: number,
    checksLeft = MOVE_CHECKS_MAX,
  ): Pending["timer"] =>
    setTimeout(async () => {
      const alive =
        WAITS_WHILE_WORKER_ANSWERS.has(name) &&
        checksLeft > 1 &&
        ((await workerAnswers()) || (await workerAnswers()));
      const entry = pending.get(id);
      if (entry === undefined) return;
      if (alive) entry.timer = deadline(name, id, checksLeft - 1);
      else {
        pending.delete(id);
        entry.reject(new RpcError("TIMEOUT", "worker did not answer"));
      }
    }, LONG_TIMEOUTS[name] ?? timeoutMs);

  const workerAnswers = (): Promise<boolean> =>
    call("app.state").then(
      () => true,
      (error: RpcError) => error.code !== "TIMEOUT",
    );

  const call = <N extends ProcedureName>(
    name: N,
    ...args: InputOf<N> extends undefined ? [] : [InputOf<N>]
  ): Promise<OutputOf<N>> => {
    if (closed) return Promise.reject(new RpcError("CLOSED", "worker connection closed"));
    const schemas = procedureSchemas(name);
    if (schemas === undefined)
      return Promise.reject(new RpcError("UNKNOWN_PROCEDURE", "unknown procedure"));
    const input = schemas.input.safeParse(args[0]);
    if (!input.success)
      return Promise.reject(new RpcError("BAD_INPUT", `invalid input for ${name}`));
    return new Promise<OutputOf<N>>((resolve, reject) => {
      const id = nextId++;
      pending.set(id, {
        timer: deadline(name, id),
        reject,
        resolve: (output) => {
          const checked = schemas.output.safeParse(output);
          if (checked.success) resolve(checked.data as OutputOf<N>);
          else reject(new RpcError("BAD_OUTPUT", `invalid output from ${name}`));
        },
      });
      try {
        post({ kind: "call", id, procedure: name, input: input.data });
      } catch (error) {
        clearTimeout(pending.get(id)?.timer);
        pending.delete(id);
        reject(error as RpcError);
      }
    });
  };

  return {
    call,

    subscribe: <N extends SubscriptionName>(
      topic: N,
      input: SubInputOf<N>,
      onEvent: (event: EventOf<N>) => void,
      onError?: (error: RpcError) => void,
    ): (() => void) => {
      if (closed) throw new RpcError("CLOSED", "worker connection closed");
      const schemas = subscriptionSchemas(topic);
      const parsed = schemas?.input.safeParse(input);
      if (parsed === undefined || !parsed.success)
        throw new RpcError("BAD_INPUT", `invalid input for ${topic}`);
      const id = nextId++;
      listeners.set(id, { topic, onEvent: onEvent as (event: never) => void, onError });
      try {
        post({ kind: "subscribe", id, topic, input: parsed.data });
      } catch (error) {
        listeners.delete(id);
        throw error;
      }
      return () => {
        if (!listeners.delete(id) || closed) return;
        callIsolated(() => post({ kind: "unsubscribe", id }));
      };
    },
  };
};

export type RpcClient = ReturnType<typeof createRpcClient>;
