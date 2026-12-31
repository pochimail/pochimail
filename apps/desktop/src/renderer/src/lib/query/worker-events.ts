import { logFailure } from "#renderer/lib/log-failure.ts";
import type { ScanFailureReason } from "#renderer/lib/scan-failure.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";

const INITIAL_BACKOFF_MS = 250;
const MAX_BACKOFF_MS = 4000;

export type AccountEvent = Extract<
  EventOf<"app.events">,
  { type: "NeedsReauth" | "Reconnected" | "AccountRemoved" }
>;

type AppEventHandlers = {
  readonly onMailboxChanged: () => void;
  readonly onScanFailed: (reason: ScanFailureReason, accountId: string, resumeAt?: number) => void;
  readonly onScanEnded: () => void;
  readonly onDigestReady: () => void;
  readonly onAccountChanged: (event: AccountEvent) => void;
  readonly onSyncChanged: (finished: boolean) => void;
  readonly onOnline: () => void;
  readonly onScanCompleted: (accountId: string) => void;
};

const dispatchAppEvent = (event: EventOf<"app.events">, handlers: AppEventHandlers): void => {
  switch (event.type) {
    case "ActionApplied":
    case "ActionUndone":
    case "ActionFailed":
      handlers.onMailboxChanged();
      break;
    case "ScanCompleted":
      handlers.onScanCompleted(event.accountId);
      handlers.onMailboxChanged();
      break;
    case "ScanFailed":
      handlers.onScanFailed(event.reason, event.accountId, event.resumeAt);
      handlers.onScanEnded();
      break;
    case "DigestReady":
      handlers.onDigestReady();
      break;
    case "NeedsReauth":
    case "Reconnected":
    case "AccountRemoved":
      handlers.onAccountChanged(event);
      break;
    case "SyncChanged":
      handlers.onSyncChanged(!event.running);
      break;
    case "Online":
      handlers.onOnline();
      break;
  }
};

const IGNORE_ALL: AppEventHandlers = {
  onMailboxChanged: () => {},
  onScanFailed: () => {},
  onScanEnded: () => {},
  onDigestReady: () => {},
  onAccountChanged: () => {},
  onSyncChanged: () => {},
  onOnline: () => {},
  onScanCompleted: () => {},
};

export const subscribeAppEvents = (
  client: RpcClient,
  listeners: Partial<AppEventHandlers> = {},
): (() => void) => {
  const handlers = { ...IGNORE_ALL, ...listeners };
  let closed = false;
  let currentUnsubscribe: (() => void) | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let backoffMs = INITIAL_BACKOFF_MS;

  const connect = () => {
    if (closed) return;
    try {
      currentUnsubscribe = client.subscribe(
        "app.events",
        undefined,
        (event: EventOf<"app.events">) => {
          backoffMs = INITIAL_BACKOFF_MS;
          dispatchAppEvent(event, handlers);
        },
        (error) => {
          logFailure("app.events", error);
          currentUnsubscribe = undefined;
          if (closed) return;
          retryTimer = setTimeout(connect, backoffMs);
          backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
        },
      );
    } catch (error) {
      logFailure("app.events", error);
      currentUnsubscribe = undefined;
      if (closed) return;
      retryTimer = setTimeout(connect, backoffMs);
      backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
    }
  };

  connect();
  return () => {
    closed = true;
    if (retryTimer !== undefined) clearTimeout(retryTimer);
    currentUnsubscribe?.();
    currentUnsubscribe = undefined;
  };
};
