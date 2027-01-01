import { AiUnavailable } from "@pochimail/classification/errors";
import { RULES_UNSURE_REASON } from "@pochimail/classification/rules/rules-classifier";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { StorageError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { createClassifyStages, type ScanPipelineDeps } from "../jobs/scan-pipeline.ts";

type ReclassifyUnsureDeps = Pick<
  ScanPipelineDeps,
  "uow" | "provider" | "classifier" | "clock" | "workspaceId" | "accountId"
>;

interface ReclassifyUnsureReport {
  readonly retried: number;
  readonly unavailable: boolean;
}

const PAGE = 200;
const BATCH = 100;

const stopReport = (error: unknown, retried: number) =>
  error instanceof StorageError ? err(error) : ok({ retried, unavailable: false });

export class ReclassifyUnsure {
  private readonly stages: ReturnType<typeof createClassifyStages>;

  constructor(private readonly deps: ReclassifyUnsureDeps) {
    this.stages = createClassifyStages(deps);
  }

  async execute(signal: CancelSignal): AsyncResult<ReclassifyUnsureReport, StorageError> {
    const listed = await this.listUnsure();
    if (!listed.ok) return listed;
    const unsure = listed.value;
    let retried = 0;
    for (let at = 0; at < unsure.length && !signal.aborted; at += BATCH) {
      const ids = unsure.slice(at, at + BATCH);
      const decided = await this.stages.classify.process({ ids });
      if (!decided.ok) {
        if (decided.error instanceof AiUnavailable) return ok({ retried, unavailable: true });
        return stopReport(decided.error, retried);
      }
      const signaled = await this.stages.signals.process(decided.value);
      if (!signaled.ok) return stopReport(signaled.error, retried);
      retried += ids.length;
    }
    return ok({ retried, unavailable: false });
  }

  private async listUnsure(): AsyncResult<MessageId[], StorageError> {
    const { uow, workspaceId, accountId } = this.deps;
    const unsure: MessageId[] = [];
    let cursor: string | undefined;
    do {
      const page = await uow.reads.derived.list(workspaceId, accountId, {
        limit: PAGE,
        ...(cursor === undefined ? {} : { cursor }),
      });
      if (!page.ok) return page;
      for (const row of page.value.items)
        if (row.reason.includes(RULES_UNSURE_REASON)) unsure.push(row.messageId);
      cursor = page.value.nextCursor ?? undefined;
    } while (cursor !== undefined);
    return ok(unsure);
  }
}
