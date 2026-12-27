import {
  type CancelSignal,
  callIsolated,
  createCancelSource,
  type Unsubscribe,
} from "@pochimail/kernel/common";
import { Offline } from "@pochimail/kernel/errors";
import type { Result } from "@pochimail/kernel/result";
import { isPaused } from "./adaptive-polling.ts";
import type { Timer } from "./event-batching.ts";
import type { PowerMonitor } from "./power-monitor.ts";
import { DEFAULT_RETRY_POLICY, retryDelayMs } from "./retry.ts";

/** A connection that lasted this long was healthy, so the backoff starts over. */
const STABLE_MS = 60_000;

interface ListenerDeps {
  readonly listen: (signal: CancelSignal) => Promise<Result<void, Error>>;
  readonly power: PowerMonitor;
  readonly timer: Timer;
  readonly random: () => number;
  readonly onError: (error: unknown) => void;
}

/** Keeps `listen` running: reconnects with backoff, and stops while asleep or offline. */
export function keepListening(deps: ListenerDeps): Unsubscribe {
  const { listen, power, timer, random, onError } = deps;
  let attempt = 0;
  let paused = isPaused(power.current());
  let stopCurrent: () => void = () => {};

  const connect = (): void => {
    const source = createCancelSource();
    const stopStable = timer.set(() => {
      attempt = 0;
    }, STABLE_MS);
    stopCurrent = () => {
      stopStable();
      source.abort();
    };
    const report = (error: unknown) => {
      if (!source.signal.aborted && !(error instanceof Offline)) callIsolated(() => onError(error));
    };
    void listen(source.signal)
      .then((ended) => {
        if (!ended.ok) report(ended.error);
      }, report)
      .then(() => {
        stopStable();
        if (source.signal.aborted) return;
        attempt += 1;
        stopCurrent = timer.set(connect, retryDelayMs(attempt, DEFAULT_RETRY_POLICY, random));
      });
  };

  const offPower = power.onChange((state) => {
    if (isPaused(state) === paused) return;
    paused = isPaused(state);
    attempt = 0;
    if (paused) stopCurrent();
    else connect();
  });
  if (!paused) connect();

  return () => {
    offPower();
    stopCurrent();
  };
}
