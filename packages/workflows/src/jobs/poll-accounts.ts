import type { Unsubscribe } from "@pochimail/kernel/common";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { FOCUSED_POLL_MS, VISIBLE_POLL_MS } from "@pochimail/mailbox/policies/poll-cadence";
import type { MailPush } from "@pochimail/mailbox/ports/mail-reader";
import { createAdaptivePolling } from "@pochimail/pipeline/adaptive-polling";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import { keepListening } from "@pochimail/pipeline/reconnecting-listener";
import { createTimerScheduler } from "@pochimail/pipeline/timer-scheduler";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import type { DomainEvent } from "../events.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import type { SyncRunner } from "../use-cases/sync-runner.ts";

interface PollAccountsDeps {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly syncs: SyncRunner;
  readonly timer: Timer;
  readonly onError: (error: unknown) => void;
  readonly power: PowerMonitor;
  readonly activity: WindowActivity;
  readonly events: Pick<EventBus<DomainEvent>, "subscribe">;
  /** The accounts whose server can say that something changed. */
  readonly pushOf?: (accountId: AccountId) => MailPush | undefined;
}

export function pollAccounts(deps: PollAccountsDeps): Unsubscribe {
  const polling = createAdaptivePolling({
    scheduler: createTimerScheduler(deps.timer),
    power: deps.power,
    activity: deps.activity,
    cadence: { focusedMs: FOCUSED_POLL_MS, visibleMs: VISIBLE_POLL_MS, hiddenMs: null },
    onError: deps.onError,
  });
  const stops = new Map<AccountId, Unsubscribe>();
  let stopped = false;
  const unwatch = (accountId: AccountId) => {
    stops.get(accountId)?.();
    stops.delete(accountId);
  };
  const watch = (accountId: AccountId) => {
    if (stopped) return;
    unwatch(accountId);
    const stopPolling = polling.watch(accountId, async (signal) => {
      await deps.syncs.run(accountId, signal);
    });
    const push = deps.pushOf?.(accountId);
    const stopListening =
      push &&
      keepListening({
        listen: (signal) => push.watch(() => polling.trigger(accountId), signal),
        power: deps.power,
        timer: deps.timer,
        random: Math.random,
        onError: deps.onError,
      });
    stops.set(accountId, () => {
      stopListening?.();
      stopPolling();
    });
  };

  void deps.uow.reads.accounts.list(deps.workspaceId).then((listed) => {
    if (listed.ok) for (const account of listed.value) watch(account.id);
  });
  const offConnected = deps.events.subscribe("AccountConnected", (event) =>
    watch(event.payload.accountId),
  );
  const offState = deps.events.subscribe("AccountStateChanged", (event) => {
    if (event.payload.state === "disconnected") unwatch(event.payload.accountId);
  });
  return () => {
    offConnected();
    offState();
    stopped = true;
    for (const accountId of [...stops.keys()]) unwatch(accountId);
    polling.dispose();
  };
}
