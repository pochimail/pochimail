import { RefreshSignals } from "@pochimail/classification/use-cases/refresh-signals";
import type { Clock } from "@pochimail/kernel/clock";
import { createCancelSource } from "@pochimail/kernel/common";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import { createTimerScheduler } from "@pochimail/pipeline/timer-scheduler";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { errorName } from "../common/error-name.ts";

const DAY_MS = 86_400_000;
const yieldToEventLoop = () => new Promise<void>((resolve) => setImmediate(resolve));

export interface SignalRefresh {
  /** Resolves once every refresh running now has ended (orderly shutdown, tests). */
  idle(): Promise<void>;
  /** Cancels what runs, stops the daily schedule and waits for the runs to end. */
  stop(): Promise<void>;
}

/**
 * Keeps the stored signals current as mail ages (the lists and the Overview read them): every account is refreshed
 * once the worker starts, after each completed scan, and then every day. One refresh runs per account at a time and
 * a request that arrives meanwhile is dropped (the next one covers it); the daily run leaves an account whose scan
 * is running alone. A failure is logged, never fatal.
 */
export function refreshSignalsOnSchedule(options: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly clock: Clock;
  readonly scans: Pick<ScanRunner, "busy">;
  readonly workspaceId: WorkspaceId;
  readonly adapters: { readonly timer: Timer; readonly logger: Logger };
}): SignalRefresh {
  const { bus, uow, scans, workspaceId } = options;
  const { timer, logger } = options.adapters;
  const refresh = new RefreshSignals({
    uow,
    clock: options.clock,
    pause: yieldToEventLoop,
  });
  const cancel = createCancelSource();
  const running = new Map<AccountId, Promise<void>>();

  const run = (accountId: AccountId): Promise<void> => {
    const live = running.get(accountId);
    if (live) return live;
    const started = (async () => {
      try {
        const done = await refresh.execute({ workspaceId, accountId }, cancel.signal);
        if (!done.ok && done.error.code !== "operation.cancelled")
          logger.error("signals not refreshed", { code: done.error.code });
      } catch (cause) {
        logger.error(`signals not refreshed (${errorName(cause)})`, { code: "storage.failed" });
      }
    })().finally(() => running.delete(accountId));
    running.set(accountId, started);
    return started;
  };

  const everyAccount = async (): Promise<void> => {
    const accounts = await uow.reads.accounts.list(workspaceId);
    if (!accounts.ok) return logger.error("signals not refreshed", { code: accounts.error.code });
    for (const { id } of accounts.value) {
      if (cancel.signal.aborted) return;
      if (!scans.busy(id)) await run(id);
    }
  };

  const offScan = bus.subscribe("ScanCompleted", (event) => {
    void run(event.payload.accountId);
  });
  const stopDaily = createTimerScheduler(timer).every(DAY_MS, everyAccount);
  const first = everyAccount();

  return {
    idle: async () => {
      await first;
      await Promise.all(running.values());
    },
    stop: async () => {
      offScan();
      stopDaily();
      cancel.abort();
      await first;
      await Promise.all(running.values());
    },
  };
}
