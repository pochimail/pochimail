import type { Result } from "./result.ts";

export type AsyncResult<T, E> = Promise<Result<T, E>>;

export type Unsubscribe = () => void;

export const callIsolated = (call: () => void): void => {
  try {
    call();
  } catch {}
};

export interface CancelSignal {
  readonly aborted: boolean;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "abort", listener: () => void): void;
}

export function createCancelSource(): { signal: CancelSignal; abort: () => void } {
  const listeners = new Set<() => void>();
  const signal: CancelSignal & { aborted: boolean } = {
    aborted: false,
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
  };
  return {
    signal,
    abort: () => {
      if (signal.aborted) return;
      signal.aborted = true;
      for (const listener of [...listeners]) callIsolated(listener);
    },
  };
}

export interface Page<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export interface PageRequest {
  readonly limit: number;
  readonly cursor?: string;
}
