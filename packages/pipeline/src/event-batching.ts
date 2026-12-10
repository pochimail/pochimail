export type Timer = {
  set(fn: () => void, ms: number): () => void;
};

export type EventBatcherOptions<E> = {
  readonly windowMs: number;
  readonly timer: Timer;
  readonly coalesce: (events: readonly [E, ...E[]]) => E;
  readonly emit: (event: E) => void;
};

export interface EventBatcher<E> {
  add(event: E): void;
  flush(): void;
}

export function createEventBatcher<E>(options: EventBatcherOptions<E>): EventBatcher<E> {
  let pending: [E, ...E[]] | null = null;
  let cancel: (() => void) | null = null;

  function flush(): void {
    cancel?.();
    cancel = null;
    const batch = pending;
    pending = null;
    if (batch) options.emit(options.coalesce(batch));
  }

  return {
    add(event) {
      if (pending) {
        pending.push(event);
        return;
      }
      pending = [event];
      cancel = options.timer.set(flush, options.windowMs);
    },
    flush,
  };
}
