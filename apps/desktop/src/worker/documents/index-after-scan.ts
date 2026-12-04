import type { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { DomainEventOf } from "@pochimail/workflows/events";

/** Batches read after one scan; the rest waits for the next scan or `documents.index`, so a scan never drags on. */
const MAX_BATCHES_PER_SCAN = 3;

type ScanCompleted = DomainEventOf<"ScanCompleted">;

/** The one event this listens to, so a test needs no bus. */
interface ScanBus {
  subscribe(
    type: "ScanCompleted",
    handler: (event: ScanCompleted) => Promise<void> | void,
  ): () => void;
}

/**
 * Part of a scan: once an account's scan completed, the attachment metadata of its mail with documents is read from
 * the provider in bounded batches (#365). Resumable (read messages are marked); a failure is logged, never fatal. A
 * run that outlives the bus budget is never joined by a second one for the same account.
 */
export function indexAfterScan(options: {
  readonly bus: ScanBus;
  readonly index: Pick<IndexAttachments, "execute">;
  readonly workspaceId: WorkspaceId;
  readonly logger: Logger;
}): void {
  const { bus, index, workspaceId, logger } = options;
  const running = new Set<AccountId>();
  bus.subscribe("ScanCompleted", async (event) => {
    const { accountId } = event.payload;
    if (running.has(accountId)) return;
    running.add(accountId);
    try {
      for (let batch = 0; batch < MAX_BATCHES_PER_SCAN; batch += 1) {
        const done = await index.execute(workspaceId, accountId, new AbortController().signal);
        if (!done.ok) return logger.error("attachments not indexed", { code: done.error.code });
        if (!done.value.more) return;
      }
    } catch {
      logger.error("attachments not indexed", { code: "storage.failed" });
    } finally {
      running.delete(accountId);
    }
  });
}
