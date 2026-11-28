import { AiUnavailable } from "@pochimail/classification/errors";
import { RULES_UNSURE_REASON } from "@pochimail/classification/rules/rules-classifier";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { StorageError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { createClassifyStages, type ScanPipelineDeps } from "../jobs/scan-pipeline.ts";

export type ReclassifyUnsureDeps = Pick<
  ScanPipelineDeps,
  "uow" | "classifier" | "clock" | "workspaceId" | "accountId"
>;

export interface ReclassifyUnsureReport {
  /** Messages offered to the classifier again. */
  readonly retried: number;
  /** The classifier was still unavailable, so nothing changed; the next run tries again. */
  readonly unavailable: boolean;
}

const PAGE = 200;
const BATCH = 100;

/**
 * Gives a second look to the mail the first rules-only pass left unsure, once the models are ready: only messages
 * whose recorded decision is the unsure fallback are classified again, through the scan's own stages, so no new full
 * scan is needed and mail the rules decided with confidence is left alone.
 */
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
        return decided.error instanceof StorageError
          ? err(decided.error)
          : ok({ retried, unavailable: false });
      }
      await this.stages.signals.process(decided.value);
      retried += ids.length;
    }
    return ok({ retried, unavailable: false });
  }

  /** The messages whose recorded decision is the unsure fallback, read page by page from the derived rows. */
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
