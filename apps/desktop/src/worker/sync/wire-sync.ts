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
import { FindFlaggedMail } from "@pochimail/workflows/use-cases/find-flagged-mail";
import { FindPastAccountEvents } from "@pochimail/workflows/use-cases/find-past-account-events";
import { ReadMailboxState } from "@pochimail/workflows/use-cases/read-mailbox-state";
import { ResortMisreadMail } from "@pochimail/workflows/use-cases/resort-misread-mail";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import { causeName } from "#shared/cause-name.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { yieldToEventLoop } from "#worker/common/yield-to-event-loop.ts";
import { watchConnection } from "./connectivity.ts";

type Bus = Parameters<typeof pollAccounts>[0]["events"];

const RESORT_PAUSE_MS = 2_000;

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
  readonly power: PowerMonitor;
  readonly awaitsChoice: (accountId: string) => Promise<boolean>;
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
    awaitsChoice: deps.awaitsChoice,
    syncFor: (account) =>
      new RunIncrementalSync({
        uow,
        provider: adapters.providerFor(account),
        clock,
        cursorCodec: scanCursorCodec,
        pause: yieldToEventLoop,
      }),
    classifyFor: (account) =>
      new ClassifyPending({
        uow,
        provider: adapters.providerFor(account),
        classifier,
        clock,
        workspaceId,
        accountId: account.id,
      }),
    flaggedFor: (account) =>
      new FindFlaggedMail({
        uow,
        provider: adapters.providerFor(account),
        clock,
        pause: yieldToEventLoop,
      }),
    stateFor: (account) =>
      new ReadMailboxState({
        uow,
        provider: adapters.providerFor(account),
        pause: yieldToEventLoop,
      }),
    pastFor: (account) =>
      new FindPastAccountEvents({ uow, provider: adapters.providerFor(account) }),
    resortFor: (account) =>
      new ResortMisreadMail({
        uow,
        provider: adapters.providerFor(account),
        classifier,
        clock,
        workspaceId,
        accountId: account.id,
        pause: () => new Promise((resume) => void adapters.timer.set(resume, RESORT_PAUSE_MS)),
      }),
    onPastError: (code) =>
      adapters.logger.error("old mail not read", { code, operation: "sync.past" }),
    onCrash: (cause) =>
      adapters.logger.error(`sync crashed (${causeName(cause)})`, { operation: "sync.run" }),
    flush,
  });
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
