import {
  type AcceptedRule,
  RULE_BATCH_LIMIT,
  RULE_CONFIDENCE_THRESHOLD,
  RULE_MIN_AGE_MS,
  ruleBatchId,
} from "@pochimail/actions/policies/accepted-rules";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import { createTimerScheduler } from "@pochimail/pipeline/timer-scheduler";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { type ApplyProcedureDeps, createApplyProcedure } from "#worker/common/apply-procedure.ts";
import { errorName } from "#worker/common/error-name.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

const DAY_MS = 86_400_000;

export function wireRules(
  deps: ApplyProcedureDeps & {
    readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
    readonly settings: Pick<ManageSettings, "get">;
    readonly scans: Pick<ScanRunner, "busy">;
    readonly signals: { refresh(accountId: AccountId): Promise<boolean> };
    readonly flush: () => Promise<void>;
    readonly ready: Promise<void>;
    readonly timer: Timer;
    readonly logger: Logger;
  },
) {
  const { uow, workspaceId, clock, logger, signals, scans } = deps;
  const apply = createApplyProcedure(deps);
  let stopped = false;
  let requested = false;
  let running: Promise<void> | undefined;

  const accepted = async (): Promise<readonly AcceptedRule[]> =>
    unwrap(await deps.settings.get(workspaceId)).rules;

  const failed = (cause: unknown) =>
    logger.error(`accepted rules not applied (${errorName(cause)})`, { code: "storage.failed" });

  const refreshed = async (): Promise<AccountId[]> => {
    const ready: AccountId[] = [];
    for (const { id } of unwrap(await uow.reads.accounts.list(workspaceId))) {
      if (stopped) break;
      if (!scans.busy(id) && (await signals.refresh(id))) ready.push(id);
    }
    return ready;
  };

  const applyRule = async (type: AcceptedRule["type"], accounts: readonly AccountId[]) => {
    const batchId = ruleBatchId(type, crypto.randomUUID());
    let left = RULE_BATCH_LIMIT;
    let applied = 0;
    for (const accountId of accounts) {
      const rule = (await accepted()).find((each) => each.type === type);
      if (stopped || rule === undefined || left === 0) break;
      try {
        const messageIds = unwrap(
          await uow.reads.mailboxFacts.messageIdsOfConfidence(workspaceId, accountId, {
            category: type,
            protectingSignals: PROTECTING_SIGNALS,
            confidence: "sure",
            except: [],
            limit: left,
            unattended: {
              receivedAfter: rule.since,
              receivedUntil: new Date(clock.now().getTime() - RULE_MIN_AGE_MS).toISOString(),
              minConfidence: RULE_CONFIDENCE_THRESHOLD,
            },
          }),
        );
        if (messageIds.length === 0) continue;
        left -= messageIds.length;
        const done = await apply(
          { accountId, kind: "archive", messageIds: [...messageIds], confirmed: false, batchId },
          [rule],
        );
        applied += done.applied;
      } catch (cause) {
        failed(cause);
      }
    }
    return applied;
  };

  const pass = async (): Promise<void> => {
    const rules = await accepted();
    if (rules.length === 0) return;
    const accounts = await refreshed();
    let count = 0;
    for (const { type } of rules) count += await applyRule(type, accounts);
    await deps.flush();
    if (count > 0) logger.info("accepted rules applied", { count });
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

  const off = [
    deps.bus.subscribe("ScanCompleted", () => void run()),
    deps.bus.subscribe("SyncCompleted", () => void run()),
  ];
  const stopDaily = createTimerScheduler(deps.timer).every(DAY_MS, run);
  void run();

  return {
    idle: async (): Promise<void> => {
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
