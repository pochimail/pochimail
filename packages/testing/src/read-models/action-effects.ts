import { type ActionLog, actionLogSchema } from "@pochimail/actions/model/action";
import { DEFAULT_EMAIL_TYPE } from "@pochimail/classification/model/email-type";
import { NotFound, StorageError } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { fakeSenderHash } from "@pochimail/kernel/testing/fake-sender-hash";
import type { IncomingMessage, Message } from "@pochimail/mailbox/model/message";
import { copy, type Data, key } from "../in-memory-store-data.ts";
import type { WriteRepositories } from "../uow-types.ts";
import { newSenderDomains } from "./sender-domain-store.ts";

function appendActionLog(data: Data, entry: ActionLog): Result<void, StorageError> {
  if (!actionLogSchema.safeParse(entry).success)
    return err(new StorageError("Invalid action log entry"));
  const k = key(entry.workspaceId, entry.id);
  if (data.actionLog.has(k)) return err(new StorageError("Action log entry already exists"));
  data.actionLog.set(k, copy(entry));
  applyActionEffects(data, k, entry);
  return ok(undefined);
}

function applyActionEffects(data: Data, k: string, entry: ActionLog): void {
  const first = entry.command.messageIds[0] ?? "";
  const owner = data.messages.get(key(entry.workspaceId, first));
  if (owner !== undefined) data.actionLogAccount.set(k, owner.accountId);
  const { kind } = entry.command;
  if (
    (entry.outcome !== "applied" && entry.outcome !== "undone") ||
    (kind !== "archive" && kind !== "unarchive")
  )
    return;
  for (const id of entry.command.messageIds) {
    const mk = key(entry.workspaceId, id);
    const m = data.messages.get(mk);
    if (m !== undefined) data.messages.set(mk, { ...m, archived: kind === "archive" });
  }
}

function storeMessage(m: IncomingMessage, existing: Message | undefined): Message {
  return copy({
    ...m,
    category: existing?.category ?? DEFAULT_EMAIL_TYPE,
    topicIds: existing?.topicIds ?? m.topicIds,
    senderHash: fakeSenderHash(m.accountId, m.from),
    ...(existing?.archived === undefined ? {} : { archived: existing.archived }),
    ...(m.flagged === undefined && existing?.flagged !== undefined
      ? { flagged: existing.flagged }
      : {}),
  });
}

export function upsertMessages(data: Data, messages: readonly IncomingMessage[]): void {
  const recordDomain = newSenderDomains(data);
  for (const m of messages) {
    const k = key(m.workspaceId, m.id);
    const existing = data.messages.get(k);
    const stored = storeMessage(m, existing);
    if (!existing) {
      const next = (data.counters.get("ingest") ?? 0) + 1;
      data.counters.set("ingest", next);
      data.messageSequence.set(k, next);
      recordDomain(stored, m.from);
    }
    data.messages.set(k, stored);
  }
}

/** The writes that change stored messages one column at a time. */
export function messageWrites(
  data: () => Data,
  fail: () => StorageError | null,
): Pick<
  WriteRepositories["messages"],
  | "setCategory"
  | "setTopics"
  | "markUnreadable"
  | "markAccountEvents"
  | "markFlagged"
  | "settleFlagged"
  | "markTrashed"
  | "applyMailboxState"
> {
  const patch = async (ws: string, id: string, change: Partial<Message>) => {
    const failure = fail();
    if (failure) return err(failure);
    const existing = data().messages.get(key(ws, id));
    if (!existing) return err(new NotFound("Message"));
    data().messages.set(key(ws, id), { ...existing, ...change });
    return ok(undefined);
  };
  return {
    setCategory: (ws, id, category) => patch(ws, id, { category }),
    setTopics: (ws, id, topicIds) => patch(ws, id, { topicIds: [...topicIds] }),
    markUnreadable: async (ws, ids, at) => {
      for (const id of ids) data().unreadable.set(key(ws, id), at);
      return ok(undefined);
    },
    markAccountEvents: async (ws, accountId, found) => {
      for (const { id, accountEvent } of found) {
        if (accountEvent === undefined) continue;
        if (data().messages.get(key(ws, id))?.accountId !== accountId) continue;
        const marked = await patch(ws, id, { accountEvent });
        if (!marked.ok) return marked;
      }
      return ok(undefined);
    },
    markFlagged: async (ws, accountId, ids) => {
      for (const id of ids) {
        if (data().messages.get(key(ws, id))?.accountId !== accountId) continue;
        const marked = await patch(ws, id, { flagged: true });
        if (!marked.ok) return marked;
      }
      return ok(undefined);
    },
    markTrashed: async (ws, accountId, ids) => {
      for (const id of ids) {
        if (data().messages.get(key(ws, id))?.accountId !== accountId) continue;
        const marked = await patch(ws, id, { trashed: true });
        if (!marked.ok) return marked;
      }
      return ok(undefined);
    },
    applyMailboxState: async (ws, accountId, places, restorable) => {
      const unlisted: Message["id"][] = [];
      for (const m of [...data().messages.values()]) {
        if (m.workspaceId !== ws || m.accountId !== accountId) continue;
        const inbox = places.inbox.includes(m.id);
        if (inbox || places.kept.includes(m.id))
          await patch(ws, m.id, {
            outOfInbox: !inbox,
            trashed: !restorable.includes(m.id) && (m.trashed ?? false),
          });
        else if (places.trash.includes(m.id)) await patch(ws, m.id, { trashed: true });
        else if (!m.trashed) unlisted.push(m.id);
      }
      return ok(unlisted);
    },
    settleFlagged: async (ws, accountId) => {
      for (const m of [...data().messages.values()]) {
        if (m.workspaceId !== ws || m.accountId !== accountId || m.flagged !== undefined) continue;
        const marked = await patch(ws, m.id, { flagged: false });
        if (!marked.ok) return marked;
      }
      return ok(undefined);
    },
  };
}

export const actionLogWrites = (
  data: () => Data,
  fail: () => StorageError | null,
): Pick<WriteRepositories["actionLog"], "append" | "setUnsent"> => ({
  append: async (entry) => {
    const failure = fail();
    return failure ? err(failure) : appendActionLog(data(), entry);
  },
  setUnsent: async (ws, idempotencyKey, unsent) => {
    const failure = fail();
    if (failure) return err(failure);
    if (unsent) data().unsentActions.set(key(ws, idempotencyKey), true);
    else data().unsentActions.delete(key(ws, idempotencyKey));
    return ok(undefined);
  },
});
