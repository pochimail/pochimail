import type { Account } from "@pochimail/accounts/model/account";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import { pollAccounts } from "@pochimail/workflows/jobs/poll-accounts";
import { scanCursorCodec } from "@pochimail/workflows/jobs/scan-pipeline";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ClassifyPending } from "@pochimail/workflows/use-cases/classify-pending";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import type { EventOf } from "#shared/ipc/contract.ts";
import { watchConnection } from "./connectivity.ts";

type Bus = Parameters<typeof pollAccounts>[0]["events"];

/**
 * Keeps connected accounts up to date after their first scan: one sync runner, polled by the power- and window-aware
 * scheduler, and the worker's one online/offline status that replays queued actions.
 */
export const wireSync = (deps: {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly scans: ScanRunner;
  readonly classifier: Classifier;
  readonly flush: () => Promise<void>;
  readonly bus: Bus;
  readonly emit: (event: EventOf<"app.events">) => void;
  readonly replay: Parameters<typeof watchConnection>[0]["replay"];
  readonly adapters: {
    readonly providerFor: (account: Account) => MailProvider;
    readonly timer: Timer;
    readonly logger: Logger;
    readonly activity: WindowActivity;
  };
  /** What the scheduler reads: the machine's state, or a stand-in that is always plugged in. */
  readonly power: PowerMonitor;
}) => {
  const { uow, workspaceId, clock, scans, classifier, flush, bus, adapters, power } = deps;
  const connectivity = watchConnection({
    bus,
    timer: adapters.timer,
    emit: deps.emit,
    replay: deps.replay,
  });
  const syncs = new SyncRunner({
    uow,
    workspaceId,
    clock,
    scans,
    syncFor: (account) =>
      new RunIncrementalSync({
        uow,
        provider: adapters.providerFor(account),
        clock,
        cursorCodec: scanCursorCodec,
      }),
    classifyFor: (account) =>
      new ClassifyPending({ uow, classifier, clock, workspaceId, accountId: account.id }),
    flush,
  });
  // A signed-in-again account is worth syncing again; until then a poll leaves it alone.
  bus.subscribe("AccountConnected", (event) => syncs.reconnected(event.payload.accountId));
  bus.subscribe("AccountStateChanged", (event) => {
    if (event.payload.state === "connected") syncs.reconnected(event.payload.accountId);
  });
  const stopPolling = pollAccounts({
    uow,
    workspaceId,
    syncs,
    timer: adapters.timer,
    onError: () => adapters.logger.error("sync poll failed", { operation: "sync.poll" }),
    power,
    activity: adapters.activity,
    events: bus,
  });
  return { syncs, stopPolling, connectivity };
};
