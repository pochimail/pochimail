import { callIsolated, type Unsubscribe } from "@pochimail/kernel/common";
import { EventError } from "@pochimail/kernel/errors";
import type { EventEnvelope } from "@pochimail/kernel/event";
import { err, ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "./event-batching.ts";
import { DEFAULT_HANDLER_TIMEOUT_MS, type EventBus, type EventBusOptions } from "./event-bus.ts";

type InMemoryEventBusOptions<E extends EventEnvelope> = EventBusOptions & {
  readonly parse: (input: unknown) => E | undefined;
  readonly logger: Logger;
  readonly timer: Timer;
};

type Subscriber = {
  readonly types: ReadonlySet<string> | "all";
  readonly handler: (event: EventEnvelope) => void | Promise<void>;
  active: boolean;
  tail: Promise<void>;
};

const TIMED_OUT = Symbol("timed out");

export function createInMemoryEventBus<E extends EventEnvelope>(
  options: InMemoryEventBusOptions<E>,
): EventBus<E> {
  const timeoutMs = options.handlerTimeoutMs ?? DEFAULT_HANDLER_TIMEOUT_MS;
  const subscribers = new Set<Subscriber>();

  function reportSafely(code: "event.handler_failed" | "event.handler_timeout", thrown = ""): void {
    callIsolated(() => options.logger.error(`event handler did not complete${thrown}`, { code }));
  }

  async function deliver(subscriber: Subscriber, event: EventEnvelope): Promise<void> {
    if (!subscriber.active) return;
    let cancel = () => {};
    const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
      cancel = options.timer.set(() => resolve(TIMED_OUT), timeoutMs);
    });
    try {
      const run = Promise.resolve().then(() => subscriber.handler(event));
      run.catch(() => {});
      const outcome = await Promise.race([run, timeout]);
      if (outcome === TIMED_OUT) reportSafely("event.handler_timeout");
    } catch (cause) {
      const name = cause instanceof Error ? cause.name : "unknown";
      reportSafely("event.handler_failed", ` (${name})`);
    } finally {
      cancel();
    }
  }

  function add(types: Subscriber["types"], handler: Subscriber["handler"]): Unsubscribe {
    const subscriber: Subscriber = { types, handler, active: true, tail: Promise.resolve() };
    subscribers.add(subscriber);
    return () => {
      subscriber.active = false;
      subscribers.delete(subscriber);
    };
  }

  return {
    async publish(input: unknown) {
      const event = options.parse(input);
      if (!event) return err(new EventError());
      const pending: Promise<void>[] = [];
      for (const subscriber of [...subscribers]) {
        if (subscriber.types !== "all" && !subscriber.types.has(event.type)) continue;
        subscriber.tail = subscriber.tail.then(() => deliver(subscriber, event));
        pending.push(subscriber.tail);
      }
      await Promise.all(pending);
      return ok(undefined);
    },
    subscribe(type, handler) {
      return add(new Set<string>([type]), handler as Subscriber["handler"]);
    },
  };
}
