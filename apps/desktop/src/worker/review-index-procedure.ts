import { AccountId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Handlers } from "../shared/ipc/server.ts";
import type { DisplayReader, ReviewProcedureDeps } from "./review-deps.ts";

/** Senders whose domain is read in one call: a page of live reads, a few at a time. */
const INDEX_BATCH = 100;

/**
 * `review.indexSenders`: the domain of senders that have none yet (ADR 0014 addendum), read from the provider by
 * the sender's newest message and stored by sender hash. Never an address or a name; without a provider it indexes
 * nothing and the lists keep showing one row per sender.
 */
export function createReviewIndexProcedure(
  deps: ReviewProcedureDeps,
): Pick<Handlers["procedures"], "review.indexSenders"> {
  const { uow, workspaceId } = deps;
  /** The domains of the senders in `todo`, read through their newest message; senders without one are left out. */
  const read = async (
    reader: DisplayReader,
    todo: readonly { senderHash: string; messageId: string }[],
  ): Promise<{ senderHash: string; domain: string }[]> => {
    const fields = await reader.fetchDisplayFields(
      todo.map((sender) => sender.messageId),
      new AbortController().signal,
    );
    if (!fields.ok) return [];
    const domains = new Map(fields.value.map((f) => [f.id, f.domain] as const));
    return todo.flatMap((sender) => {
      const domain = domains.get(sender.messageId) ?? "";
      return domain === "" ? [] : [{ senderHash: sender.senderHash, domain }];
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
