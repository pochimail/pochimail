export interface Faults<E extends Error> {
  failWith(error: E, options?: { times?: number }): void;
  clear(): void;
  take(): E | null;
}

export function createFaults<E extends Error>(): Faults<E> {
  let pending: { error: E; remaining: number } | null = null;
  return {
    failWith(error, options = {}) {
      pending = { error, remaining: options.times ?? Number.POSITIVE_INFINITY };
    },
    clear() {
      pending = null;
    },
    take() {
      if (!pending) return null;
      const { error } = pending;
      pending.remaining -= 1;
      if (pending.remaining <= 0) pending = null;
      return error;
    },
  };
}
