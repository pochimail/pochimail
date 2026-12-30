import { DomainError, type ErrorCode } from "@pochimail/kernel/errors";
import type { Logger } from "@pochimail/logger/logger";
import { createEventBatcher } from "./batcher.ts";
import {
  type EventOf,
  type InputOf,
  type OutputOf,
  type ProcedureName,
  procedureSchemas,
  type SubInputOf,
  type SubscriptionName,
  subscriptionSchemas,
} from "./contract.ts";
import {
  clientMessageSchema,
  type RpcErrorCode,
  type ServerMessage,
  withinMessageLimit,
} from "./protocol.ts";
import type { Transport } from "./transport.ts";

export type Handlers = {
  procedures: { [N in ProcedureName]?: (input: InputOf<N>) => Promise<OutputOf<N>> | OutputOf<N> };
  subscriptions: {
    [N in SubscriptionName]?: (
      input: SubInputOf<N>,
      emit: (event: EventOf<N>) => void,
    ) => (() => void) | undefined;
  };
};

const failure = (id: number, code: RpcErrorCode, message: string): ServerMessage => ({
  kind: "failure",
  id,
  error: { code, message },
});

const EXPECTED_REFUSALS: ReadonlySet<ErrorCode> = new Set([
  "auth.sign_in_cancelled",
  "operation.cancelled",
  "provider.auth_expired",
  "provider.offline",
  "provider.rate_limited",
]);

const safeErrorName = (cause: unknown): string =>
  cause instanceof Error && /^[A-Za-z]{1,19}$/.test(cause.name) ? cause.name : "unknown";

type FailureLog = Pick<Logger, "warn" | "error">;

export const serveRpc = (
  transport: Transport,
  handlers: Handlers,
  logger?: FailureLog,
): (() => void) => {
  const active = new Map<number, () => void>();
  const batcher = createEventBatcher<unknown>((events) =>
    transport.post({ kind: "batch", events }),
  );
  const post = (message: ServerMessage): void => transport.post(message);
  let closed = false;

  const teardown = (): void => {
    if (closed) return;
    closed = true;
    for (const stop of active.values()) stop();
    active.clear();
    batcher.stop();
  };
  transport.onClose(teardown);
  const report = (name: string, code: RpcErrorCode, cause?: unknown): void => {
    const domainCode = cause instanceof DomainError ? cause.code : undefined;
    const level = domainCode && EXPECTED_REFUSALS.has(domainCode) ? "warn" : "error";
    const thrown = cause === undefined ? "" : ` (${safeErrorName(cause)})`;
    logger?.[level](`ipc ${name} failed ${code}${thrown}`, domainCode && { code: domainCode });
  };
  const failSubscription = (sub: number, code: RpcErrorCode, message: string): void => {
    active.get(sub)?.();
    active.delete(sub);
    batcher.drop(sub);
    post({ kind: "subscription-error", sub, error: { code, message } });
  };

  const call = async (id: number, procedure: string, rawInput: unknown): Promise<void> => {
    const schemas = procedureSchemas(procedure);
    if (schemas === undefined) {
      report("unknown procedure", "UNKNOWN_PROCEDURE");
      post(failure(id, "UNKNOWN_PROCEDURE", "unknown procedure"));
      return;
    }
    const input = schemas.input.safeParse(rawInput);
    if (!input.success) {
      report(procedure, "BAD_INPUT");
      post(failure(id, "BAD_INPUT", `invalid input for ${procedure}`));
      return;
    }
    const handler = handlers.procedures[procedure as ProcedureName] as
      | ((value: unknown) => unknown)
      | undefined;
    if (handler === undefined) {
      report(procedure, "NOT_IMPLEMENTED");
      post(failure(id, "NOT_IMPLEMENTED", `${procedure} is not implemented`));
      return;
    }
    let output: unknown;
    try {
      output = await handler(input.data);
    } catch (cause) {
      report(procedure, "HANDLER_FAILED", cause);
      post(failure(id, "HANDLER_FAILED", `${procedure} failed`));
      return;
    }
    const checked = schemas.output.safeParse(output);
    if (!checked.success) {
      report(procedure, "BAD_OUTPUT");
      post(failure(id, "BAD_OUTPUT", `invalid output from ${procedure}`));
      return;
    }
    if (!closed) post({ kind: "result", id, output: checked.data });
  };

  const subscribe = (sub: number, topic: string, rawInput: unknown): void => {
    const fail = (code: RpcErrorCode, message: string) =>
      post({ kind: "subscription-error", sub, error: { code, message } });
    const schemas = subscriptionSchemas(topic);
    if (schemas === undefined) {
      report("unknown subscription", "UNKNOWN_PROCEDURE");
      fail("UNKNOWN_PROCEDURE", "unknown subscription");
      return;
    }
    if (active.has(sub)) {
      report(topic, "BAD_INPUT");
      fail("BAD_INPUT", "subscription id already in use");
      return;
    }
    const input = schemas.input.safeParse(rawInput);
    if (!input.success) {
      report(topic, "BAD_INPUT");
      fail("BAD_INPUT", `invalid input for ${topic}`);
      return;
    }
    const handler = handlers.subscriptions[topic as SubscriptionName] as
      | ((value: unknown, emit: (event: unknown) => void) => (() => void) | undefined)
      | undefined;
    if (handler === undefined) {
      report(topic, "NOT_IMPLEMENTED");
      fail("NOT_IMPLEMENTED", `${topic} is not implemented`);
      return;
    }
    const keyOf = schemas.coalesceKey as ((event: unknown) => string) | undefined;
    const eventSchema = schemas.event;
    let stop: (() => void) | undefined;
    let reportedBadEvent = false;
    active.set(sub, () => stop?.());
    try {
      stop = handler(input.data, (event) => {
        if (closed || !active.has(sub)) return;
        const checked = eventSchema.safeParse(event);
        if (!checked.success) {
          if (!reportedBadEvent) report(topic, "BAD_OUTPUT");
          reportedBadEvent = true;
          return;
        }
        if (!batcher.push(sub, checked.data, keyOf?.(checked.data))) {
          report(topic, "OVERFLOW");
          failSubscription(sub, "OVERFLOW", `${topic}: renderer is not keeping up`);
        }
      });
    } catch (cause) {
      report(topic, "HANDLER_FAILED", cause);
      active.delete(sub);
      fail("HANDLER_FAILED", `${topic} failed`);
      return;
    }
  };

  transport.onMessage((data) => {
    if (closed) return;
    const message = withinMessageLimit(data)
      ? clientMessageSchema.safeParse(data)
      : ({ success: false } as const);
    if (!message.success) {
      report("unreadable message", "BAD_INPUT");
      const id = (data as { id?: unknown } | null)?.id;
      if (typeof id === "number" && Number.isInteger(id) && id >= 0)
        post(failure(id, "BAD_INPUT", "malformed message"));
      return;
    }
    const value = message.data;
    if (value.kind === "call") void call(value.id, value.procedure, value.input);
    else if (value.kind === "subscribe") subscribe(value.id, value.topic, value.input);
    else if (value.kind === "unsubscribe") {
      active.get(value.id)?.();
      active.delete(value.id);
      batcher.drop(value.id);
    } else batcher.ack();
  });
  return teardown;
};
