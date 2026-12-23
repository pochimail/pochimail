type Handle = ReturnType<typeof setTimeout>;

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
    waiting: () => pending.size,
    clearAll: () => {
      for (const handle of pending) stop(handle);
      pending.clear();
    },
  };
}
