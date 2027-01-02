import type { DomainError } from "@pochimail/kernel/errors";
import { AccountId, type MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { Handlers } from "#shared/ipc/server.ts";
import type { ReviewProcedureDeps } from "./review-deps.ts";

const INDEX_BATCH = 100;

export function createReviewIndexProcedure(
  deps: ReviewProcedureDeps,
): Pick<Handlers["procedures"], "review.indexSenders"> {
  const { uow, workspaceId } = deps;
  const read = async (
    reader: DisplayFieldsReader<DomainError>,
    todo: readonly { senderHash: string; messageId: MessageId }[],
  ): Promise<{ senderHash: string; domain: string; accountMail: boolean }[]> => {
    const fields = await reader.fetchDisplayFields(
      todo.map((sender) => sender.messageId),
      new AbortController().signal,
    );
    if (!fields.ok) return [];
    const found = new Map(fields.value.map((f) => [f.id, f] as const));
    return todo.flatMap((sender) => {
      const { domain = "", accountMail = false } = found.get(sender.messageId) ?? {};
      return domain === "" ? [] : [{ senderHash: sender.senderHash, domain, accountMail }];
    });
  };
  return {
    "review.indexSenders": async ({ accountId: raw }) => {
      const id = AccountId(raw);
      if (!id.ok) return { indexed: 0 };
      const account = await uow.reads.accounts.get(workspaceId, id.value);
      const reader = account.ok ? deps.displayFor?.(account.value) : undefined;
      const todo = await uow.reads.mailboxFacts.unindexedSenders(
        workspaceId,
        id.value,
        INDEX_BATCH,
      );
      if (reader === undefined || !todo.ok || todo.value.length === 0) return { indexed: 0 };
      const entries = await read(reader, todo.value);
      if (entries.length === 0) return { indexed: 0 };
      const written = await uow.run(async (tx) => {
        const recorded = await tx.repositories.senderDomains.record(workspaceId, id.value, entries);
        return recorded.ok ? ok(undefined) : recorded;
      });
      return { indexed: written.ok ? entries.length : 0 };
    },
  };
}
