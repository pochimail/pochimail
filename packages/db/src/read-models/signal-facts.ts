import type { AccountReader } from "@pochimail/accounts/ports/account-repository";
import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import type { SignalFacts } from "@pochimail/classification/model/message-facts";
import type { SignalFactsSource } from "@pochimail/classification/ports/message-source";
import { NotFound } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import type { SenderHasher } from "@pochimail/mailbox/ports/sender-hasher";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { decodeReasons } from "../mailbox/suspicious-reasons.ts";
import { guard, sqlHelpers } from "../shared/sql.ts";

const factsRow = z.object({
  id: messageIdSchema,
  account_id: accountIdSchema,
  sender_hash: z.string(),
  category: z.string(),
  received_at: z.string(),
  opened: z.number(),
  has_list_unsubscribe: z.number(),
  saved_count: z.number().nullable(),
  suspicious_reason_code: z.string().nullable(),
  suspicious_confidence: z.number().nullable(),
  vip: z.number().nullable(),
  replied_count: z.number().nullable(),
  last_in_thread: z.number(),
  decided_category: emailTypeSchema.nullable(),
  decided_confidence: z.number().nullable(),
});

/** Threads are optional context: a message without a stored thread is a thread of one. */
const FACTS = `SELECT m.id AS id, m.account_id AS account_id, m.sender_hash AS sender_hash, m.category AS category,
    m.received_at AS received_at, m.opened AS opened, m.has_list_unsubscribe AS has_list_unsubscribe,
    m.saved_count AS saved_count, m.suspicious_reason_code AS suspicious_reason_code,
    m.suspicious_confidence AS suspicious_confidence, ss.vip AS vip, ss.replied_count AS replied_count,
    t.id IS NULL OR json_extract(t.message_ids, '$[#-1]') IS m.id AS last_in_thread,
    d.category AS decided_category, d.confidence AS decided_confidence
  FROM message m
    LEFT JOIN sender_stats ss ON ss.workspace_id = m.workspace_id AND ss.account_id = m.account_id
      AND ss.sender_hash = m.sender_hash
    LEFT JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
    LEFT JOIN thread t ON t.workspace_id = m.workspace_id AND t.id = m.thread_id
  WHERE m.workspace_id = ? AND m.id IN (SELECT value FROM json_each(?))
  ORDER BY m.id`;

type FactsRow = z.infer<typeof factsRow>;

function factsOf(r: FactsRow, owner: string): SignalFacts {
  const suspicious =
    r.suspicious_reason_code === null
      ? undefined
      : {
          reasons: decodeReasons(r.suspicious_reason_code),
          confidence: r.suspicious_confidence ?? 0.5,
        };
  const decision =
    r.decided_category === null || r.decided_confidence === null
      ? undefined
      : { category: r.decided_category, confidence: r.decided_confidence };
  return {
    messageId: r.id,
    fromOwner: r.sender_hash === "" ? undefined : r.sender_hash === owner,
    ...(suspicious === undefined ? {} : { suspicious }),
    ...(decision === undefined ? {} : { decision }),
    storedCategory: r.category,
    receivedAt: r.received_at,
    opened: r.opened === 1,
    lastInThread: r.last_in_thread === 1,
    senderVip: r.vip === 1,
    senderRepliedCount: r.replied_count ?? 0,
    hasListUnsubscribe: r.has_list_unsubscribe === 1,
    ...(r.saved_count === null ? {} : { attachmentCount: r.saved_count }),
  };
}

const idRow = z.object({ id: messageIdSchema });

/**
 * Classification's plain-data view of a message: one join of the message, its decision, its thread and its sender's stats per
 * call, however many ids it is given, never a read per message. Built from the stored rows; the in-memory test
 * store builds the same view.
 */
export function signalFactsOver(
  db: Database,
  deps: { readonly accounts: AccountReader; readonly senderHasher: SenderHasher },
): SignalFactsSource {
  const { all } = sqlHelpers(db);
  return {
    async forMessages(ws, accountId, ids) {
      const account = await deps.accounts.get(ws, accountId);
      if (!account.ok) return account;
      const rows = guard(() => all(FACTS, ws, JSON.stringify(ids)).map((r) => factsRow.parse(r)));
      if (!rows.ok) return rows;
      if (rows.value.length < new Set(ids).size) return err(new NotFound("Message"));
      const owner = deps.senderHasher.hash(accountId, account.value.address);
      return ok(rows.value.filter((r) => r.account_id === accountId).map((r) => factsOf(r, owner)));
    },
    listDecided: async (ws, accountId, after, limit) =>
      guard(() =>
        all(
          `SELECT m.id AS id FROM message m
             JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.id > ?
           ORDER BY m.id LIMIT ?`,
          ws,
          accountId,
          after ?? "",
          Math.max(1, Math.floor(limit)),
        ).map((r) => idRow.parse(r).id),
      ),
  };
}
