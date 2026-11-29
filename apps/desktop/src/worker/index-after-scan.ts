import type { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";

/** Batches read after one scan; the rest waits for the next scan or `documents.index`, so a scan never drags on. */
const MAX_BATCHES_PER_SCAN = 8;

/**
 * Part of a scan: once an account's scan completed, the attachment metadata of its mail with documents is read from
 * the provider in bounded batches (#365). Resumable (read messages are marked); a failure is logged, never fatal.
 */
export function indexAfterScan(options: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly index: IndexAttachments;
  readonly workspaceId: WorkspaceId;
  readonly logger: Logger;
}): void {
  const { bus, index, workspaceId, logger } = options;
  bus.subscribe("ScanCompleted", async (event) => {
    try {
      for (let batch = 0; batch < MAX_BATCHES_PER_SCAN; batch += 1) {
        const done = await index.execute(
          workspaceId,
          event.payload.accountId,
          new AbortController().signal,
        );
        if (!done.ok) return logger.error("attachments not indexed", { code: done.error.code });
        if (!done.value.more) return;
      }
    } catch {
      logger.error("attachments not indexed", { code: "storage.failed" });
    }
  });
}
