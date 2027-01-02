import type { Account } from "@pochimail/accounts/model/account";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { LearnedRuleRepository } from "@pochimail/classification/ports/learned-rule-repository";
import { CountTopics } from "@pochimail/classification/use-cases/count-topics";
import { CountTypes } from "@pochimail/classification/use-cases/count-types";
import { CountUnclassified } from "@pochimail/classification/use-cases/count-unclassified";
import { GetDigestStatus } from "@pochimail/cleanup/use-cases/get-digest-status";
import { GetLastCheck } from "@pochimail/cleanup/use-cases/get-last-check";
import { GetOverview } from "@pochimail/cleanup/use-cases/get-overview";
import type { Clock } from "@pochimail/kernel/clock";
import { type DomainError, NotFound } from "@pochimail/kernel/errors";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { CountedMail } from "@pochimail/mailbox/use-cases/count-mail";
import { lacksMailAccess } from "@pochimail/net/oauth/providers";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { createInMemoryEventBus } from "@pochimail/pipeline/in-memory-event-bus";
import type { JobQueue } from "@pochimail/pipeline/job-queue";
import type { OutboxStore } from "@pochimail/pipeline/outbox";
import { createOutboxRelay } from "@pochimail/pipeline/outbox-relay";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import { registrationOf } from "@pochimail/providers/registry";
import { parseDomainEvent } from "@pochimail/workflows/events";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork as UnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { registrationIdOf } from "#providers/adapters.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import type { NotifyMessage } from "#shared/notifications.ts";
import type { SettingsStore } from "#shared/settings.ts";
import { wireAccounts } from "./accounts/wire-accounts.ts";
import { createActivityProcedures } from "./activity/activity-procedures.ts";
import { createCleanupProcedures } from "./cleanup/cleanup-procedures.ts";
import { createFollowedSenderProcedures } from "./cleanup/followed-senders.ts";
import { wireAcceptedSenders } from "./cleanup/run-accepted-senders.ts";
import { createSenderQuestionProcedures } from "./cleanup/sender-question.ts";
import { wireCleanup } from "./cleanup/wire-cleanup.ts";
import { ManageSettings } from "./common/manage-settings.ts";
import { yieldBetweenPages } from "./common/yield-between-pages.ts";
import { createConnectionsProcedures } from "./connections/connections-procedures.ts";
import {
  composeDocumentProcedures,
  type DocumentAdapters,
} from "./documents/document-procedures.ts";
import { ALWAYS_PLUGGED } from "./environment/static-environment.ts";
import { createHandlers, type WorkerHandlers } from "./handlers.ts";
import { wireClassifier } from "./learning/wire-classifier.ts";
import { createArrivalsProcedures } from "./mailbox/arrivals-procedures.ts";
import { createSenderMailProcedures } from "./mailbox/sender-mail-procedures.ts";
import type { ModelsControl } from "./models/model-host-client.ts";
import { wireModels } from "./models/wire-models.ts";
import { wireNotifications } from "./notifications/wire-notifications.ts";
import { createOverviewProcedures } from "./overview/overview-procedures.ts";
import { readPosition } from "./reading/read-position.ts";
import { createReadingProcedures } from "./reading/reading-procedures.ts";
import { createReviewProcedures } from "./review/review-procedures.ts";
import { wireScans } from "./scan/wire-scans.ts";
import { wireSignals } from "./signals/wire-signals.ts";
import { wireSync } from "./sync/wire-sync.ts";

export interface WorkerAdapters {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly random: () => number;
  readonly timer: Timer;
  readonly logger: Logger;
  readonly newJobId: () => string;
  readonly uow: UnitOfWork;
  readonly outboxStore: OutboxStore;
  readonly queue: JobQueue;
  readonly settings: SettingsStore;
  readonly classifier: Classifier;
  readonly learnedRules?: LearnedRuleRepository;
  readonly power?: PowerMonitor;
  readonly activity: WindowActivity;
  readonly sendNotification?: (message: NotifyMessage) => void;
  readonly clearClassifierCache?: () => void;
  readonly providerFor: (account: Account) => MailProvider;
  /** The same mail, asked how far back it is read and how much that is. */
  readonly historyFor: (account: Account) => CountedMail<DomainError>;
  readonly displayFor?: (account: Account) => DisplayFieldsReader<DomainError>;
  readonly documents?: DocumentAdapters;
  readonly models?: ModelsControl;
}

export interface WorkerApp {
  readonly handlers: Handlers;
  readonly emitAppEvent: WorkerHandlers["emitAppEvent"];
  /** Nothing is read until its owner says how far back. */
  awaitsChoice(accountId: string): Promise<boolean>;
  deliverEvents(): Promise<void>;
  stopScans(accountId: string): Promise<void>;
  forgetAccount(accountId: string): Promise<void>;
  idle(): Promise<void>;
  stop(): Promise<void>;
  accountConnected(accountId: AccountId): void;
}

export function createWorkerApp(adapters: WorkerAdapters): WorkerApp {
  const { workspaceId, clock } = adapters;
  const uow = yieldBetweenPages(adapters.uow);
  const bus = createInMemoryEventBus({
    parse: parseDomainEvent,
    logger: adapters.logger,
    timer: adapters.timer,
  });
  const relay = createOutboxRelay({ store: adapters.outboxStore, bus, queue: adapters.queue });

  let draining: Promise<void> = Promise.resolve();
  const flush = (): Promise<void> => {
    draining = draining.then(async () => {
      const drained = await relay.drain();
      if (!drained.ok) adapters.logger.error("event delivery failed", { code: drained.error.code });
    });
    return draining;
  };
  void flush();

  const settings = new ManageSettings({ store: adapters.settings, logger: adapters.logger });
  wireAccounts({ bus, adapters });
  wireNotifications({ bus, settings, workspaceId, adapters });
  const { classifier, limited, learning } = wireClassifier({ uow, workspaceId, clock, adapters });
  const cleanup = wireCleanup({ bus, flush, settings, adapters });
  const scans = wireScans({ uow, workspaceId, clock, classifier, limited, flush, adapters });
  const awaitsChoice = async (input: string): Promise<boolean> => {
    const id = AccountId(input);
    return id.ok && (await readPosition({ uow, workspaceId }, id.value)).state === "waiting";
  };
  let announce: (event: EventOf<"app.events">) => void = () => {};
  const { syncs, stopPolling, connectivity } = wireSync({
    uow,
    workspaceId,
    clock,
    scans,
    classifier,
    flush,
    bus,
    adapters,
    awaitsChoice,
    power: adapters.power ?? ALWAYS_PLUGGED,
    emit: (event) => announce(event),
    replay: cleanup.replay,
  });
  const signals = wireSignals({ bus, uow, clock, scans, workspaceId, adapters });
  const models = wireModels({
    models: adapters.models,
    timer: adapters.timer,
    bus,
    uow,
    workspaceId,
    classifier,
    providerFor: adapters.providerFor,
    clock,
    logger: adapters.logger,
  });
  const listAccounts = new ListAccounts({ uow });
  const base = createHandlers({
    registrationIdOf,
    accountNameOf: (id) => registrationOf(id).accountName,
    lacksMailAccess: (account) => {
      const { oauth } = registrationOf(registrationIdOf(account));
      return oauth !== undefined && lacksMailAccess(oauth, account.grantedScopes);
    },
    workspaceId,
    listAccounts,
    getOverview: new GetOverview({ uow, clock }),
    types: new CountTypes({ uow }),
    unclassified: new CountUnclassified({ uow }),
    topics: new CountTopics({ uow }),
    digestStatus: new GetDigestStatus({ tally: cleanup.tally }),
    lastCheck: new GetLastCheck({ digestState: uow.reads.digestState }),
    settings,
    scans,
    syncs,
    events: bus,
  });
  announce = base.emitAppEvent;
  const ids = { next: (prefix: string) => `${prefix}_${crypto.randomUUID()}` };
  const applying = {
    workspaceId,
    clock,
    ids,
    uow,
    onQueued: connectivity.offline,
    providerFor: adapters.providerFor,
    settings,
  };
  const acceptedSenders = wireAcceptedSenders({
    ...applying,
    bus,
    settings,
    scans,
    signals,
    flush,
    ready: cleanup.recovery,
    timer: adapters.timer,
    logger: adapters.logger,
  });
  const documents = composeDocumentProcedures({
    adapters,
    settings,
    workspaceId,
    clock,
    uow,
    bus,
  });
  const historyOf = async (accountId: AccountId) => {
    const found = await uow.reads.accounts.get(workspaceId, accountId);
    if (!found.ok) throw new NotFound("Account");
    return adapters.historyFor(found.value);
  };
  const handlers: Handlers = {
    procedures: {
      ...base.procedures,
      ...createReadingProcedures({
        uow,
        workspaceId,
        clock,
        timer: adapters.timer,
        listAccounts,
        historyOf,
        scans,
        syncs,
        startScan: base.procedures["scan.start"],
        flush,
      }),
      ...createCleanupProcedures({
        ...applying,
        ...(learning ? { learn: learning.record, move: learning.move } : {}),
        flush,
      }),
      ...createSenderQuestionProcedures({ ...applying, settings, flush }),
      ...createFollowedSenderProcedures({ workspaceId, uow, clock, settings }),
      ...models.procedures,
      ...createActivityProcedures({ workspaceId, uow }),
      ...createOverviewProcedures({ workspaceId, uow, clock }),
      ...createConnectionsProcedures({
        workspaceId,
        uow,
        clock,
        listAccounts,
        catalog: adapters.documents?.catalog,
      }),
      ...createArrivalsProcedures({ workspaceId, uow }),
      ...createSenderMailProcedures({ workspaceId, uow, providerFor: adapters.providerFor }),
      ...createReviewProcedures({
        workspaceId,
        uow,
        clock,
        ...(adapters.displayFor === undefined ? {} : { displayFor: adapters.displayFor }),
      }),
    },
    subscriptions: base.subscriptions,
  };

  if (documents) Object.assign(handlers.procedures, documents);
  models.attach(base.emitAppEvent);
  return {
    handlers,
    emitAppEvent: base.emitAppEvent,
    awaitsChoice,
    deliverEvents: flush,
    stopScans: async (accountId) => {
      const id = AccountId(accountId);
      if (id.ok) await scans.stopAccount(id.value);
    },
    forgetAccount: async (accountId) => {
      const id = AccountId(accountId);
      if (!id.ok) return;
      cleanup.tally.forget(id.value);
      const forgotten = await settings.forgetAccount(workspaceId, id.value);
      if (!forgotten.ok)
        adapters.logger.error("accepted senders not removed", { code: forgotten.error.code });
    },
    idle: async () => {
      await cleanup.recovery;
      await syncs.idle();
      await Promise.all([scans.idle(), signals.idle()]);
      await acceptedSenders.idle();
    },
    accountConnected: (accountId) => syncs.reconnected(accountId),
    stop: async () => {
      scans.dispose();
      stopPolling();
      await Promise.all([syncs.stop(), signals.stop(), acceptedSenders.stop()]);
    },
  };
}
