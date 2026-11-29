type Handle = ReturnType<typeof setTimeout>;

/**
 * Remembers every timer a test starts on `scope`, so the ones still waiting when the test file ends can be cleared.
 * Sonner removes a dismissed toast 200 ms later with a plain timer; one that fires after jsdom is torn down throws
 * "window is not defined" as an unhandled error and fails the whole run.
 */
export function trackTimers(scope: {
  setTimeout: typeof setTimeout;
  clearTimeout: typeof clearTimeout;
}) {
  const pending = new Set<Handle>();
  const start = scope.setTimeout;
  const stop = scope.clearTimeout;
  scope.setTimeout = ((callback: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => {
    const handle: Handle = start(
      (...rest: unknown[]) => {
        pending.delete(handle);
        callback(...rest);
      },
      ms,
      ...args,
    );
    pending.add(handle);
    return handle;
  }) as typeof setTimeout;
  return {
    /** How many timers have been started and have neither fired nor been cleared. */
    waiting: () => pending.size,
    clearAll: () => {
      for (const handle of pending) stop(handle);
      pending.clear();
    },
  };
}
