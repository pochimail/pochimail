import { LEARNED_VERSION } from "@pochimail/classification/rules/learned-layer";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { sanitizeIncoming } from "@pochimail/mailbox/policies/sanitize-incoming";
import { MISREAD_HEALED } from "@pochimail/mailbox/ports/cursor-repository";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { createClassifyStages, type ScanPipelineDeps } from "../jobs/scan-pipeline.ts";

interface ResortMisreadMailDeps
  extends Pick<
    ScanPipelineDeps,
    "uow" | "provider" | "classifier" | "clock" | "workspaceId" | "accountId"
  > {
  /** Lets other work run between two batches. */
  readonly pause: () => Promise<void>;
}

const BATCH = 200;

const decode = (token: string | undefined): SyncCursor | null => {
  if (token === undefined) return null;
  const [scope, at] = JSON.parse(token) as [string, string];
  return { scope, token: at };
};

/**
 * Walks the mailbox once more and sorts the stored mail again from what each page holds, except
 * what the user decided. It resumes from its own cursor and ends for good.
 */
export class ResortMisreadMail {
  constructor(private readonly deps: ResortMisreadMailDeps) {}

  async execute(
    { workspaceId, accountId }: Pick<ResortMisreadMailDeps, "workspaceId" | "accountId">,
    signal: CancelSignal,
  ): AsyncResult<void, DomainError> {
    const { uow, provider, pause } = this.deps;
    const stored = await uow.reads.cursors.get(workspaceId, accountId, MISREAD_HEALED.scope);
    if (!stored.ok) return stored;
    if (stored.value?.token === MISREAD_HEALED.token) return ok(undefined);

    let cursor = decode(stored.value?.token);
    while (!signal.aborted) {
      const page = await provider.sync(cursor, signal);
      if (!page.ok) return page;
      const { messages, nextCursor, hasMore } = page.value;
      const sorted = await this.resort(messages, signal);
      if (!sorted.ok) return sorted;
      if (signal.aborted) break;
      cursor = nextCursor;
      const saved = await uow.run(async (tx) => {
        // The account may have been removed while the provider answered.
        const account = await tx.repositories.accounts.get(workspaceId, accountId);
        if (!account.ok) return account;
        return tx.repositories.cursors.set(workspaceId, accountId, {
          scope: MISREAD_HEALED.scope,
          token: hasMore
            ? JSON.stringify([nextCursor.scope, nextCursor.token])
            : MISREAD_HEALED.token,
        });
      });
      if (!saved.ok) return saved;
      if (!hasMore) break;
      await pause();
    }
    return ok(undefined);
  }

  private async resort(
    messages: readonly IncomingMessage[],
    signal: CancelSignal,
  ): AsyncResult<void, DomainError> {
    const { uow, workspaceId, accountId } = this.deps;
    const inHand = new Map<MessageId, IncomingMessage>(
      messages
        .flatMap((m) => sanitizeIncoming(m, { workspaceId, accountId }))
        .map((m) => [m.id, m]),
    );
    const derived = await uow.reads.derived.listForMessages(workspaceId, [...inHand.keys()]);
    if (!derived.ok) return derived;
    const ids = derived.value
      .filter((d) => d.modelVersion !== LEARNED_VERSION)
      .map((d) => d.messageId);
    const stages = createClassifyStages(this.deps, inHand);
    for (let at = 0; at < ids.length && !signal.aborted; at += BATCH) {
      if (at > 0) await this.deps.pause();
      const decided = await stages.classify.process({ ids: ids.slice(at, at + BATCH) });
      if (!decided.ok) return err(decided.error as DomainError);
      const signaled = await stages.signals.process(decided.value);
      if (!signaled.ok) return err(signaled.error as DomainError);
    }
    return ok(undefined);
  }
}
