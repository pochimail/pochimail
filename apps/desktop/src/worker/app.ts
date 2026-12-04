import type { Account } from "@pochimail/accounts/model/account";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { LearnedRuleRepository } from "@pochimail/classification/ports/learned-rule-repository";
import { CountTopics } from "@pochimail/classification/use-cases/count-topics";
import { CountTypes } from "@pochimail/classification/use-cases/count-types";
import { CountUnclassified } from "@pochimail/classification/use-cases/count-unclassified";
import { GetDigestStatus } from "@pochimail/cleanup/use-cases/get-digest-status";
import { GetOverview } from "@pochimail/cleanup/use-cases/get-overview";
import { RecordDigestReady } from "@pochimail/cleanup/use-cases/record-digest-ready";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { createInMemoryEventBus } from "@pochimail/pipeline/in-memory-event-bus";
import type { JobQueue } from "@pochimail/pipeline/job-queue";
import type { OutboxStore } from "@pochimail/pipeline/outbox";
import { createOutboxRelay } from "@pochimail/pipeline/outbox-relay";
import { createPowerLimiter } from "@pochimail/pipeline/power-limiter";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import { parseDomainEvent } from "@pochimail/workflows/events";
import { CLASSIFY_LIMITS, limitClassifier } from "@pochimail/workflows/jobs/limit-classifier";
import { pauseScansOnLowPower } from "@pochimail/workflows/jobs/pause-scans-on-low-power";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork as UnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { RunScan } from "@pochimail/workflows/use-cases/run-scan";
import { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import type { EventOf } from "../shared/ipc/contract.ts";
import type { Handlers } from "../shared/ipc/server.ts";
import type { NotifyMessage } from "../shared/notifications.ts";
import type { DeviceName } from "../shared/platform-port.ts";
import type { SettingsStore } from "../shared/settings.ts";
import { startAccountSync } from "./account-sync.ts";
import { createActivityProcedures } from "./activity-procedures.ts";
import { createCleanupProcedures } from "./cleanup-procedures.ts";
import { watchConnection } from "./connectivity.ts";
import { createDigestTally } from "./digest-tally.ts";
import { composeDocumentProcedures, type DocumentAdapters } from "./document-procedures.ts";
import { createHandlers, type WorkerHandlers } from "./handlers.ts";
import { createLearning } from "./learning.ts";
import { logScanFailure } from "./log-scan-failure.ts";
import { createMainNotifier } from "./main-notifier.ts";
import { ManageSettings } from "./manage-settings.ts";
import type { ModelsControl } from "./model-host-client.ts";
import { modelsProcedures } from "./models-procedures.ts";
import { wireModels } from "./models-watch.ts";
import { notifyOnEvents } from "./notify-on-events.ts";
import { replayPendingActions, resolvePendingActions } from "./pending-actions.ts";
import { proposeAfterScan } from "./propose-after-scan.ts";
import { refreshSignalsOnSchedule } from "./refresh-signals.ts";
import { createReviewProcedures, type DisplayReader } from "./review-procedures.ts";

/**
 * Everything the worker needs from the outside, as ports. The fixture bundle (dev/E2E) and M2's SQLite and real
 * provider adapters are two implementations of this one shape; nothing in `createWorkerApp` or the handlers names either.
 */
export interface WorkerAdapters {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly random: () => number;
  readonly timer: Timer;
  readonly logger: Logger;
  /** A new, unique id for a scan job. */
  readonly newJobId: () => string;
  readonly uow: UnitOfWork;
  readonly outboxStore: OutboxStore;
  readonly queue: JobQueue;
  readonly settings: SettingsStore;
  readonly classifier: Classifier;
  /** What the person taught Pochi; absent in demo mode and tests that do not learn. */
  readonly learnedRules?: LearnedRuleRepository;
  /** Without it scans keep one classify batch at a time and never pause for power. */
  readonly power?: PowerMonitor;
  /** What the main window is doing, for the polling cadence (ADR 0004). */
  readonly activity: WindowActivity;
  /** One way to main, which shows Pochimail's own notifications; without it nothing is announced. */
  readonly sendNotification?: (message: NotifyMessage) => void;
  /** Drops what the model host remembers of mail; called when an account is removed. */
  readonly clearClassifierCache?: () => void;
  /** The mail provider of one connected account. */
  readonly providerFor: (account: Account) => MailProvider;
  /** Subjects and snippets of one account's emails, read live for the Review lists; without it they show counts only. */
  readonly displayFor?: (account: Account) => DisplayReader;
  readonly deviceName: () => DeviceName;
  /** Without it the Documents procedures are not served. */
  readonly documents?: DocumentAdapters;
  /** The first-launch model download, started after sign-in. Absent in demo mode and tests. */
  readonly models?: ModelsControl;
}

export interface WorkerApp {
  readonly handlers: Handlers;
  /** Tells every `app.events` subscriber about something the worker did outside a scan or an action. */
  readonly emitAppEvent: WorkerHandlers["emitAppEvent"];
  /** Stops an account's scans and resolves once they have ended; for the account's removal. */
  stopScans(accountId: string): Promise<void>;
  /** Drops the figures the worker keeps in memory for a removed account. */
  forgetDigest(accountId: string): void;
  /** Resolves once every running scan and sync has stopped (orderly shutdown, tests). */
  idle(): Promise<void>;
  /** Stops polling and waits for the syncs it started: call before the database closes. */
  stop(): Promise<void>;
  /** The person signed in again (a re-auth emits no event): syncing the account is worth another try. */
  accountConnected(accountId: AccountId): void;
}

/** The worker's composition root: domain use cases and workflows wired to the adapters it is given, behind the typed IPC handlers. */
export function createWorkerApp(adapters: WorkerAdapters): WorkerApp {
  const { uow, workspaceId, clock } = adapters;
  const bus = createInMemoryEventBus({
    parse: parseDomainEvent,
    logger: adapters.logger,
    timer: adapters.timer,
  });
  const relay = createOutboxRelay({ store: adapters.outboxStore, bus, queue: adapters.queue });

  // One drain at a time, so a row is never delivered twice by two overlapping drains.
  let draining: Promise<void> = Promise.resolve();
  const flush = (): Promise<void> => {
    draining = draining.then(async () => {
      const drained = await relay.drain();
      if (!drained.ok) adapters.logger.error("event delivery failed", { code: drained.error.code });
    });
    return draining;
  };
  void flush(); // events committed before a restart still go out
  // Settles actions a crash left pending; its events go out with the next flush.
  const recovery = resolvePendingActions(adapters).then(flush);

  // One status for the connection: offline errors set it, reaching the provider clears it, queued actions replay meanwhile.
  let announce: (event: EventOf<"app.events">) => void = () => {};
  const connectivity = watchConnection({
    bus,
    timer: adapters.timer,
    emit: (event) => announce(event),
    replay: async () => {
      const report = await replayPendingActions(adapters);
      await flush();
      return report;
    },
  });

  const tally = createDigestTally();
  const recordDigest = new RecordDigestReady({ tally });
  bus.subscribe("DigestReady", (event) => recordDigest.execute(event));

  bus.subscribe("AccountStateChanged", (event) => {
    if (event.payload.state === "disconnected") adapters.clearClassifierCache?.();
  });

  const settings = new ManageSettings({ store: adapters.settings, logger: adapters.logger });
  const { sendNotification } = adapters;
  if (sendNotification)
    notifyOnEvents(bus, createMainNotifier({ settings, workspaceId, send: sendNotification }));

  const limiter = adapters.power && createPowerLimiter(adapters.power, CLASSIFY_LIMITS);
  // The scan and the sync after it classify through the same, power-limited classifier.
  const learning =
    adapters.learnedRules &&
    createLearning({ uow, workspaceId, clock, rules: adapters.learnedRules });
  const model = learning ? learning.putFirst(adapters.classifier) : adapters.classifier;
  const classifier = limiter ? limitClassifier(model, limiter) : model;
  const scans = new ScanRunner({
    uow,
    workspaceId,
    newJobId: adapters.newJobId,
    scanFor: (account, { announceFailure }) => {
      const run = new RunScan({
        announceFailure,
        uow,
        provider: adapters.providerFor(account),
        classifier,
        ...(limiter
          ? {
              maxInFlightBatches: CLASSIFY_LIMITS.plugged,
              classifyConcurrency: CLASSIFY_LIMITS.plugged,
            }
          : {}),
        clock,
        queue: adapters.queue,
        random: adapters.random,
        workspaceId,
        accountId: account.id,
        flush,
      });
      return {
        execute: async (request, signal) => {
          const outcome = await run.execute(request, signal);
          if (!outcome.ok && outcome.error.code !== "operation.cancelled")
            logScanFailure(adapters.logger, outcome.error);
          return outcome;
        },
      };
    },
  });

  if (adapters.power) pauseScansOnLowPower(scans, adapters.power);

  const { syncs, stopPolling } = startAccountSync({
    uow,
    workspaceId,
    clock,
    scans,
    classifier,
    flush,
    bus,
    adapters,
  });

  const signals = refreshSignalsOnSchedule({ bus, uow, clock, scans, workspaceId, adapters });
  const propose = proposeAfterScan({ bus, uow, clock, workspaceId, logger: adapters.logger });
  const modelsApp =
    adapters.models &&
    wireModels({
      models: adapters.models,
      timer: adapters.timer,
      bus,
      uow,
      workspaceId,
      classifier,
      clock,
      logger: adapters.logger,
      settings,
    });
  const base = createHandlers({
    workspaceId,
    listAccounts: new ListAccounts({ uow }),
    getOverview: new GetOverview({ uow, clock }),
    types: new CountTypes({ uow }),
    unclassified: new CountUnclassified({ uow }),
    topics: new CountTopics({ uow }),
    digestStatus: new GetDigestStatus({ tally }),
    settings,
    scans,
    syncs,
    events: bus,
    deviceName: adapters.deviceName,
  });
  announce = base.emitAppEvent;
  const ids = { next: (prefix: string) => `${prefix}_${crypto.randomUUID()}` };
  const documents = composeDocumentProcedures({ adapters, workspaceId, clock, ids, uow, bus });
  const handlers: Handlers = {
    procedures: {
      ...base.procedures,
      ...createCleanupProcedures({
        workspaceId,
        clock,
        ids,
        ...(documents ? { untidy: documents.untidy } : {}),
        uow,
        propose,
        ...(learning ? { learn: learning.record, move: learning.move } : {}),
        flush,
        onQueued: connectivity.offline,
        providerFor: adapters.providerFor,
        autonomy: async () => {
          const current = await settings.get(workspaceId);
          if (!current.ok) throw current.error;
          return current.value.autonomy;
        },
      }),
      ...modelsProcedures({ models: modelsApp?.control, settings, workspaceId }),
      ...createActivityProcedures({ workspaceId, uow }),
      ...createReviewProcedures({
        workspaceId,
        uow,
        ...(adapters.displayFor === undefined ? {} : { displayFor: adapters.displayFor }),
      }),
    },
    subscriptions: base.subscriptions,
  };

  if (documents) Object.assign(handlers.procedures, documents.procedures);
  modelsApp?.attach(base.emitAppEvent);
  return {
    handlers,
    emitAppEvent: base.emitAppEvent,
    stopScans: async (accountId) => {
      const id = AccountId(accountId);
      if (id.ok) await scans.stopAccount(id.value);
    },
    forgetDigest: (accountId) => {
      const id = AccountId(accountId);
      if (id.ok) tally.forget(id.value);
    },
    idle: async () => {
      await recovery;
      await syncs.idle();
      await Promise.all([scans.idle(), signals.idle()]);
    },
    accountConnected: (accountId) => syncs.reconnected(accountId),
    stop: async () => {
      stopPolling();
      await Promise.all([syncs.stop(), signals.stop()]);
    },
  };
}
