import type { Account } from "@pochimail/accounts/model/account";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { JobQueue } from "@pochimail/pipeline/job-queue";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import { CLASSIFY_LIMITS } from "@pochimail/workflows/jobs/limit-classifier";
import { pauseScansOnLowPower } from "@pochimail/workflows/jobs/pause-scans-on-low-power";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { RunScan } from "@pochimail/workflows/use-cases/run-scan";
import { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { causeName } from "#shared/cause-name.ts";
import { yieldToEventLoop } from "#worker/common/yield-to-event-loop.ts";
import { logScanFailure } from "./log-scan-failure.ts";

export function wireScans(deps: {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly classifier: Classifier;
  readonly limited: boolean;
  readonly flush: () => Promise<void>;
  readonly adapters: {
    readonly newJobId: () => string;
    readonly timer: Timer;
    readonly providerFor: (account: Account) => MailProvider;
    readonly queue: JobQueue;
    readonly random: () => number;
    readonly logger: Logger;
    readonly power?: PowerMonitor | undefined;
  };
}): ScanRunner {
  const { uow, workspaceId, clock, classifier, limited, flush, adapters } = deps;
  const yielding: Classifier = {
    classify: async (messages, signal) => {
      await yieldToEventLoop();
      return classifier.classify(messages, signal);
    },
  };
  const scans = new ScanRunner({
    uow,
    workspaceId,
    clock,
    newJobId: adapters.newJobId,
    timer: adapters.timer,
    onCrash: (cause) =>
      adapters.logger.error(`scan crashed (${causeName(cause)})`, { operation: "scan" }),
    scanFor: (account, { announceFailure }) => {
      const run = new RunScan({
        announceFailure,
        uow,
        provider: adapters.providerFor(account),
        classifier: yielding,
        ...(limited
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
  return scans;
}
