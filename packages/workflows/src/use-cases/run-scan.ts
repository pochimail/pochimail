import { MarkAccountNeedsReauth } from "@pochimail/accounts/use-cases/mark-account-needs-reauth";
import { AiUnavailable } from "@pochimail/classification/errors";
import { BuildDigest } from "@pochimail/cleanup/use-cases/build-digest";
import { type AsyncResult, type CancelSignal, createCancelSource } from "@pochimail/kernel/common";
import { type DomainError, RateLimited, StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { MISREAD_HEALED } from "@pochimail/mailbox/ports/cursor-repository";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { DomainEventOf } from "../events.ts";
import { createScanPipeline, type ScanPipelineDeps } from "../jobs/scan-pipeline.ts";
import type { WorkflowUnitOfWork } from "../ports/unit-of-work.ts";
import { ClassifyPending } from "./classify-pending.ts";

export const FIRST_SCAN_DONE: SyncCursor = { scope: "first-scan", token: "done" };

interface RunScanDeps extends Omit<ScanPipelineDeps, "onBatchProcessed"> {
  readonly announceFailure?: boolean;
  readonly flush: () => Promise<void>;
}

interface RunScanRequest {
  readonly jobId: string;
  readonly processedBefore?: number;
  readonly startedAt?: string;
}

export interface RunScanOutcome {
  readonly status: "completed" | "paused";
  readonly processed: number;
}

export class RunScan {
  constructor(private readonly deps: RunScanDeps) {}

  async execute(
    request: RunScanRequest,
    signal: CancelSignal,
  ): AsyncResult<RunScanOutcome, DomainError> {
    const { uow, clock, workspaceId, accountId, flush } = this.deps;
    let failure: DomainError;
    try {
      const outcome = await this.run(request, signal);
      if (outcome.ok) return outcome;
      failure = outcome.error;
    } catch (cause) {
      failure = new StorageError("Scan crashed", { cause });
    }
    if (failure.code !== "operation.cancelled") {
      if (failure.code === "provider.auth_expired")
        await new MarkAccountNeedsReauth({ uow, clock }).execute(
          { workspaceId, accountId },
          createCancelSource().signal,
        );
      if (this.deps.announceFailure === false) return err(failure);
      const event = {
        id: `scan:${request.jobId}:failed:${clock.now().getTime()}`,
        type: "ScanFailed",
        version: 1,
        workspaceId,
        occurredAt: clock.now().toISOString(),
        payload: {
          accountId,
          errorCode: failure.code,
          ...(failure instanceof RateLimited && failure.retryAfterMs !== undefined
            ? { resumeAt: new Date(clock.now().getTime() + failure.retryAfterMs).toISOString() }
            : {}),
        },
      } satisfies DomainEventOf<"ScanFailed">;
      await uow.run(async (tx) => tx.outbox.append({ kind: "event", event }));
      await flush();
    }
    return err(failure);
  }

  private async run(
    request: RunScanRequest,
    signal: CancelSignal,
  ): AsyncResult<RunScanOutcome, DomainError> {
    const { uow, clock, workspaceId, accountId, flush } = this.deps;
    let processed = request.processedBefore ?? 0;
    let step = 0;
    const append = (event: Parameters<typeof emit>[1]) => emit(uow, event);

    // An account with nothing sorted yet has nothing to heal.
    const sorted = await uow.reads.derived.list(workspaceId, accountId, { limit: 1 });
    if (!sorted.ok) return sorted;
    if (sorted.value.items.length === 0) {
      const healed = await uow.run((tx) =>
        tx.repositories.cursors.set(workspaceId, accountId, MISREAD_HEALED),
      );
      if (!healed.ok) return healed;
    }

    const pipeline = createScanPipeline({
      ...this.deps,
      onBatchProcessed: async (count) => {
        processed += count;
        step += 1;
        await append({
          id: `scan:${request.jobId}:${step}`,
          type: "ScanProgressed",
          version: 1,
          workspaceId,
          occurredAt: clock.now().toISOString(),
          payload: { accountId, processed },
        } satisfies DomainEventOf<"ScanProgressed">);
        await flush();
      },
    });

    const run = await pipeline.run(signal);
    if (!run.ok) return err(run.error as DomainError);
    if (run.value.status === "paused") return ok({ status: "paused", processed });

    const retried = await pipeline.drainRetries(signal);
    if (!retried.ok) return err(retried.error);
    if (signal.aborted) return ok({ status: "paused", processed });

    const leftovers = await new ClassifyPending(this.deps).execute(signal);
    if (!leftovers.ok) return err(leftovers.error);
    if (signal.aborted) return ok({ status: "paused", processed });
    if (leftovers.value.unavailable) return err(new AiUnavailable());

    const done = {
      id: `scan:${request.jobId}:done`,
      type: "ScanCompleted",
      version: 1,
      workspaceId,
      occurredAt: clock.now().toISOString(),
      payload: {
        accountId,
        processed,
        ...(request.startedAt === undefined ? {} : { startedAt: request.startedAt }),
      },
    } satisfies DomainEventOf<"ScanCompleted">;
    const completed = await uow.run(async (tx) => {
      const marked = await tx.repositories.cursors.set(workspaceId, accountId, FIRST_SCAN_DONE);
      if (!marked.ok) return marked;
      return tx.outbox.append({ kind: "event", event: done });
    });
    if (!completed.ok) return err(completed.error);
    const digest = await new BuildDigest({ uow, clock }).execute(
      { workspaceId, accountId },
      signal,
    );
    if (!digest.ok) return err(digest.error);
    await flush();
    return ok({ status: "completed", processed });
  }
}

const emit = (
  uow: WorkflowUnitOfWork,
  event: DomainEventOf<"ScanProgressed"> | DomainEventOf<"ScanCompleted">,
) => uow.run(async (tx) => tx.outbox.append({ kind: "event", event }));
