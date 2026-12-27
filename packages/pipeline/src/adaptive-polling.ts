import {
  type CancelSignal,
  callIsolated,
  createCancelSource,
  type Unsubscribe,
} from "@pochimail/kernel/common";
import type { PowerMonitor, PowerState } from "./power-monitor.ts";
import type { Scheduler } from "./scheduler.ts";
import type { WindowActivity, WindowActivityState } from "./window-activity.ts";

interface PollCadence {
  readonly focusedMs: number;
  readonly visibleMs: number;
  readonly hiddenMs: number | null;
}

interface AdaptivePollingDeps {
  readonly scheduler: Scheduler;
  readonly power: PowerMonitor;
  readonly activity: WindowActivity;
  readonly cadence: PollCadence;
  readonly onError?: (error: unknown) => void;
}

interface AdaptivePolling {
  watch(key: string, task: (signal: CancelSignal) => Promise<void>): Unsubscribe;
  trigger(key: string): void;
  dispose(): void;
}

interface Watch {
  readonly task: (signal: CancelSignal) => Promise<void>;
  running: boolean;
  /** Triggered while running: run once more. */
  again: boolean;
  stopped: boolean;
  stopTimer: Unsubscribe | null;
  abort: (() => void) | null;
}

export const isPaused = (state: PowerState): boolean =>
  state.asleep || !state.online || state.batterySaver;

function reportSafely(onError: AdaptivePollingDeps["onError"], error: unknown): void {
  callIsolated(() => onError?.(error));
}

export function createAdaptivePolling(deps: AdaptivePollingDeps): AdaptivePolling {
  const { scheduler, power, activity, cadence, onError } = deps;
  const watches = new Map<string, Watch>();
  let powerState = power.current();
  let activityState: WindowActivityState = activity.current();
  let disposed = false;

  const intervalMs = (): number | null => {
    if (activityState === "focused") return cadence.focusedMs;
    if (activityState === "visible") return cadence.visibleMs;
    return cadence.hiddenMs;
  };

  const run = async (watch: Watch): Promise<void> => {
    if (watch.stopped || watch.running || isPaused(powerState)) return;
    watch.running = true;
    const source = createCancelSource();
    watch.abort = source.abort;
    try {
      await watch.task(source.signal);
    } catch (error) {
      if (!source.signal.aborted) reportSafely(onError, error);
    } finally {
      watch.running = false;
      watch.abort = null;
      settle(watch);
    }
  };

  const settle = (watch: Watch): void => {
    if (watch.stopped || disposed) return;
    if (watch.again) {
      watch.again = false;
      void run(watch);
    } else schedule(watch);
  };

  const schedule = (watch: Watch): void => {
    watch.stopTimer?.();
    watch.stopTimer = null;
    const ms = intervalMs();
    if (watch.stopped || disposed || isPaused(powerState) || ms === null) return;
    watch.stopTimer = scheduler.after(ms, async () => {
      watch.stopTimer = null;
      await run(watch);
    });
  };

  const cancel = (watch: Watch): void => {
    watch.stopTimer?.();
    watch.stopTimer = null;
    watch.again = false;
    watch.abort?.();
  };

  const offPower = power.onChange((state) => {
    const wasPaused = isPaused(powerState);
    powerState = state;
    if (isPaused(state) === wasPaused) return;
    for (const watch of watches.values()) {
      if (isPaused(state)) cancel(watch);
      else schedule(watch);
    }
  });

  const offActivity = activity.onChange((state) => {
    activityState = state;
    for (const watch of watches.values()) {
      if (!watch.running) {
        schedule(watch);
        continue;
      }
      watch.stopTimer?.();
      watch.stopTimer = null;
    }
  });

  return {
    watch(key, task) {
      if (disposed) return () => {};
      const previous = watches.get(key);
      if (previous) {
        cancel(previous);
        previous.stopped = true;
        watches.delete(key);
      }
      const watch: Watch = {
        task,
        running: false,
        again: false,
        stopped: false,
        stopTimer: null,
        abort: null,
      };
      watches.set(key, watch);
      schedule(watch);
      return () => {
        if (watches.get(key) !== watch) return;
        cancel(watch);
        watch.stopped = true;
        watches.delete(key);
      };
    },
    trigger(key) {
      const watch = watches.get(key);
      if (!watch) return;
      if (watch.running) watch.again = true;
      else void run(watch);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      offPower();
      offActivity();
      for (const watch of watches.values()) {
        cancel(watch);
        watch.stopped = true;
      }
      watches.clear();
    },
  };
}
