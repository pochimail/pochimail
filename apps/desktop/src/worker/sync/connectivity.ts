import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { EventOf } from "#shared/ipc/contract.ts";

const RETRY_MS = 30_000;

export interface Connectivity {
  offline(): void;
  online(): void;
}

export function createConnectivity(deps: {
  readonly emit: (event: EventOf<"app.events">) => void;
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
