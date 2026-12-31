import {
  type AcceptedSender,
  AUTOMATIC_BATCH_LIMIT,
  automaticBatchId,
  STILL_WRITES_AFTER_MS,
} from "@pochimail/actions/policies/accepted-senders";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import { createTimerScheduler } from "@pochimail/pipeline/timer-scheduler";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { senderKey } from "#shared/settings.ts";
import {
  type ApplyProcedureDeps,
  createApplyProcedure,
  PROTECTED_CATEGORIES,
} from "#worker/common/apply-procedure.ts";
import { errorName } from "#worker/common/error-name.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

const DAY_MS = 86_400_000;

export function wireAcceptedSenders(
  deps: ApplyProcedureDeps & {
    readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
    readonly settings: Pick<ManageSettings, "get">;
    readonly scans: Pick<ScanRunner, "busy" | "idle">;
    readonly signals: { refresh(accountId: AccountId): Promise<boolean> };
    readonly flush: () => Promise<void>;
    readonly ready: Promise<void>;
    readonly timer: Timer;
    readonly logger: Logger;
  },
) {
  const { uow, workspaceId, logger, signals, scans } = deps;
  const apply = createApplyProcedure(deps);
  let stopped = false;
  let requested = false;
  let running: Promise<void> | undefined;

  const accepted = async (): Promise<readonly AcceptedSender[]> =>
    unwrap(await deps.settings.get(workspaceId)).senders;

  const failed = (cause: unknown) =>
    logger.error(`accepted senders not archived (${errorName(cause)})`, { code: "storage.failed" });

  const refreshed = async (wanted: ReadonlySet<string>): Promise<ReadonlySet<string>> => {
    const ready = new Set<string>();
    for (const { id } of unwrap(await uow.reads.accounts.list(workspaceId))) {
      if (stopped) break;
      if (wanted.has(id) && !scans.busy(id) && (await signals.refresh(id))) ready.add(id);
    }
    return ready;
  };

  const stillWritesAfter = ({ since, mode }: AcceptedSender) =>
    mode === "watch"
      ? { onlyIfWrittenAfter: new Date(Date.parse(since) + STILL_WRITES_AFTER_MS).toISOString() }
      : {};

  const archive = async (key: string): Promise<number> => {
    const sender = (await accepted()).find((each) => senderKey(each) === key);
    if (stopped || sender === undefined) return 0;
    const accountId = unwrap(AccountId(sender.accountId));
    const messageIds = unwrap(
      await uow.reads.mailboxFacts.messageIdsOfAcceptedSender(workspaceId, accountId, {
        senderHash: sender.senderHash,
        since: sender.since,
        ...stillWritesAfter(sender),
        exceptCategories: PROTECTED_CATEGORIES,
        protectingSignals: PROTECTING_SIGNALS,
        limit: AUTOMATIC_BATCH_LIMIT,
      }),
    );
    if (messageIds.length === 0) return 0;
    const done = await apply(
      {
        accountId,
        kind: "archive",
        messageIds: [...messageIds],
        confirmed: false,
        batchId: automaticBatchId(crypto.randomUUID()),
      },
      sender,
    );
    return done.applied;
  };

  const pass = async (): Promise<void> => {
    const senders = await accepted();
    if (senders.length === 0) return;
    const ready = await refreshed(new Set(senders.map((sender) => sender.accountId)));
    let count = 0;
    for (const sender of senders) {
      if (!ready.has(sender.accountId)) continue;
      try {
        count += await archive(senderKey(sender));
      } catch (cause) {
        failed(cause);
      }
    }
    await deps.flush();
    if (count > 0) logger.info("accepted senders archived", { count });
  };

  const run = (): Promise<void> => {
    requested = true;
    running ??= (async () => {
      try {
        await deps.ready;
        while (requested && !stopped) {
          requested = false;
          await pass().catch(failed);
        }
      } catch (cause) {
        failed(cause);
      } finally {
        running = undefined;
      }
    })();
    return running;
  };

  let afterScan: Promise<void> = Promise.resolve();
  const off = [
    // A scan reports completion while its account still counts as busy. Not awaited: the scan waits for this handler.
    deps.bus.subscribe("ScanCompleted", () => {
      afterScan = scans.idle().then(run);
    }),
    deps.bus.subscribe("SyncCompleted", () => void run()),
  ];
  const stopDaily = createTimerScheduler(deps.timer).every(DAY_MS, run);
  void run();

  return {
    idle: async (): Promise<void> => {
      await afterScan;
      await running;
    },
    stop: async (): Promise<void> => {
      stopped = true;
      for (const unsubscribe of off) unsubscribe();
      stopDaily();
      await running;
    },
  };
}
