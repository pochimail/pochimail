import { AiUnavailable } from "@pochimail/classification/errors";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type DomainError, StorageError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { createClassifyStages, type ScanPipelineDeps } from "../jobs/scan-pipeline.ts";

interface ClassifyPendingDeps
  extends Pick<
    ScanPipelineDeps,
    "uow" | "provider" | "classifier" | "clock" | "workspaceId" | "accountId"
  > {
  readonly batchSize?: number;
}

interface ClassifyPendingReport {
  readonly classified: number;
  readonly unavailable: boolean;
}

const BATCH_SIZE = 100;
const RETRY_UNREADABLE_AFTER_MS = 86_400_000;

const fatal = (error: DomainError): error is StorageError => error instanceof StorageError;

export class ClassifyPending {
  private readonly stages: ReturnType<typeof createClassifyStages>;

  constructor(private readonly deps: ClassifyPendingDeps) {
    this.stages = createClassifyStages(deps);
  }

  async execute(signal: CancelSignal): AsyncResult<ClassifyPendingReport, StorageError> {
    const attempted = new Set<MessageId>();
    let classified = 0;
    let unavailable = false;
    while (!signal.aborted) {
      const listed = await this.deps.uow.reads.messages.listUnclassified(
        this.deps.workspaceId,
        this.deps.accountId,
        this.deps.batchSize ?? BATCH_SIZE,
        new Date(this.deps.clock.now().getTime() - RETRY_UNREADABLE_AFTER_MS).toISOString(),
      );
      if (!listed.ok) return listed;
      const ids = listed.value.filter((id) => !attempted.has(id));
      if (ids.length === 0) break;
      for (const id of ids) attempted.add(id);

      const done = await this.classify(ids);
      if (!done.ok) return done;
      if (done.value === "unavailable") {
        unavailable = true;
        break;
      }
      if (done.value === undefined) break;
      classified += done.value;
    }
    return ok({ classified, unavailable });
  }

  private async classify(
    ids: readonly MessageId[],
  ): AsyncResult<number | "unavailable" | undefined, StorageError> {
    const decided = await this.stages.classify.process({ ids });
    if (!decided.ok) {
      if (decided.error instanceof AiUnavailable) return ok("unavailable");
      return fatal(decided.error) ? err(decided.error) : ok(undefined);
    }
    const signals = await this.stages.signals.process(decided.value);
    if (!signals.ok) return fatal(signals.error) ? err(signals.error) : ok(undefined);
    const { uow, workspaceId } = this.deps;
    const now = await uow.reads.derived.listForMessages(workspaceId, ids);
    return now.ok ? ok(now.value.length) : now;
  }
}
