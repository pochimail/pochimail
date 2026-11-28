import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { EventOf } from "../shared/ipc/contract.ts";

const RETRY_MS = 30_000;

export interface Connectivity {
  /** A provider call found no connection. One `Offline` event per transition, then queued actions are retried on a timer. */
  offline(): void;
  /** A provider call worked. One `Online` event per transition. */
  online(): void;
}

/**
 * The worker's one online/offline status. Offline provider errors set it (a scan that could not reach the provider, an
 * action that was queued); anything that reaches the provider clears it. While offline with queued actions, it replays them
 * on a timer: a replay that settles something means the connection is back, one that still defers means it is not.
 */
export function createConnectivity(deps: {
  readonly emit: (event: EventOf<"app.events">) => void;
  /** Replays the queued actions once; undefined when it could not run. */
  readonly replay: () => Promise<
    { readonly settled: number; readonly deferred: number } | undefined
  >;
  readonly timer: Timer;
}): Connectivity {
  let offline = false;
  let stop: (() => void) | undefined;

  const arm = (): void => {
    stop?.();
    stop = deps.timer.set(() => {
      stop = undefined;
      void deps.replay().then((report) => {
        if (report !== undefined && report.settled > 0 && report.deferred === 0) online();
        else if (offline) arm();
      });
    }, RETRY_MS);
  };

  const online = (): void => {
    stop?.();
    stop = undefined;
    if (!offline) return;
    offline = false;
    deps.emit({ type: "Online" });
  };

  return {
    online,
    offline: () => {
      if (!offline) {
        offline = true;
        deps.emit({ type: "Offline" });
      }
      arm();
    },
  };
}

/**
 * `createConnectivity` wired to what the worker sees: a scan that failed offline sets the status, a scan that completed clears
 * it and replays what was approved meanwhile. One replay runs at a time: two passes over the same pending entries would reach the provider twice.
 */
export function watchConnection(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly emit: (event: EventOf<"app.events">) => void;
  readonly replay: Parameters<typeof createConnectivity>[0]["replay"];
  readonly timer: Timer;
}): Connectivity {
  let replaying: Promise<unknown> = Promise.resolve();
  const replay = () => {
    const next = replaying.then(deps.replay, deps.replay);
    replaying = next;
    return next;
  };
  const connectivity = createConnectivity({ emit: deps.emit, replay, timer: deps.timer });
  deps.bus.subscribe("ScanFailed", (event) => {
    if (event.payload.errorCode === "provider.offline") connectivity.offline();
  });
  deps.bus.subscribe("ScanCompleted", () => {
    connectivity.online();
    void replay();
  });
  return connectivity;
}
