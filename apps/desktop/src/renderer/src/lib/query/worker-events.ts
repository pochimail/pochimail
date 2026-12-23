import type { ScanFailureReason } from "#renderer/lib/scan-failure.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { OptimisticActionRegistry } from "./optimistic.ts";

const INITIAL_BACKOFF_MS = 250;
const MAX_BACKOFF_MS = 4000;

export type AccountEvent = Extract<
  EventOf<"app.events">,
  { type: "NeedsReauth" | "Reconnected" | "AccountRemoved" }
>;

type AppEventHandlers = {
  readonly registry: OptimisticActionRegistry;
  readonly onMailboxChanged: () => void;
  readonly onScanFailed: (reason: ScanFailureReason, accountId: string) => void;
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
      handlers.registry.apply(event.actionId);
      handlers.onMailboxChanged();
      break;
    case "ActionUndone":
      handlers.onMailboxChanged();
      break;
    case "ScanCompleted":
      handlers.onScanCompleted(event.accountId);
      handlers.onMailboxChanged();
      break;
    case "ActionFailed":
      handlers.registry.fail(event.actionId);
      handlers.onMailboxChanged();
      break;
    case "ScanFailed":
      handlers.onScanFailed(event.reason, event.accountId);
      handlers.onScanEnded();
      break;
    case "ScanCancelled":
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

export const subscribeAppEvents = (
  client: RpcClient,
  registry: OptimisticActionRegistry,
  onScanFailed: (reason: ScanFailureReason, accountId: string) => void = () => {},
  onMailboxChanged: () => void = () => {},
  onScanEnded: () => void = () => {},
  onDigestReady: () => void = () => {},
  onAccountChanged: AppEventHandlers["onAccountChanged"] = () => {},
  onSyncChanged: (finished: boolean) => void = () => {},
  onOnline: () => void = () => {},
  onScanCompleted: (accountId: string) => void = () => {},
): (() => void) => {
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
          dispatchAppEvent(event, {
            registry,
            onMailboxChanged,
            onScanFailed,
            onScanEnded,
            onDigestReady,
            onAccountChanged,
            onSyncChanged,
            onOnline,
            onScanCompleted,
          });
        },
        (error) => {
          console.error("[app.events]", error.code);
          registry.failAll();
          currentUnsubscribe = undefined;
          if (closed) return;
          retryTimer = setTimeout(connect, backoffMs);
          backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
        },
      );
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code: unknown }).code)
          : "UNKNOWN";
      console.error("[app.events]", code);
      registry.failAll();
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
