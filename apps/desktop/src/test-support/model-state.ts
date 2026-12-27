import type { ModelsProgress } from "#shared/models-status.ts";

/** Waits for a provisioner to end on ready or failed, however slow the disk is. */
export const createModelSignal = () => {
  const listeners = new Set<() => void>();
  return {
    onChange: (): void => {
      for (const listener of listeners) listener();
    },
    settled: (status: () => ModelsProgress | undefined): Promise<ModelsProgress["state"]> =>
      new Promise((resolve) => {
        const check = (): void => {
          const state = status()?.state;
          if (state !== "ready" && state !== "failed") return;
          listeners.delete(check);
          // Not at once: the provisioner frees its running job just after it reports the end.
          setImmediate(resolve, state);
        };
        listeners.add(check);
        check();
      }),
  };
};
