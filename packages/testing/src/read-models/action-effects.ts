import { type ActionLog, actionLogSchema } from "@pochimail/actions/model/action";
import { DEFAULT_EMAIL_TYPE } from "@pochimail/classification/model/email-type";
import { StorageError } from "@pochimail/kernel/errors";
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
