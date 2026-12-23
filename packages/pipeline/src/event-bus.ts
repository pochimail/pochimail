import type { AsyncResult, Unsubscribe } from "@pochimail/kernel/common";
import type { EventError } from "@pochimail/kernel/errors";
import type { EventEnvelope } from "@pochimail/kernel/event";

export type EventHandler<E extends EventEnvelope> = (event: E) => Promise<void> | void;

export interface EventBusOptions {
  readonly handlerTimeoutMs?: number;
}

export const DEFAULT_HANDLER_TIMEOUT_MS = 30_000;

export interface EventBus<E extends EventEnvelope = EventEnvelope> {
  publish(event: E): AsyncResult<void, EventError>;
  subscribe<T extends E["type"]>(
    type: T,
    handler: EventHandler<Extract<E, { readonly type: T }>>,
  ): Unsubscribe;
}
