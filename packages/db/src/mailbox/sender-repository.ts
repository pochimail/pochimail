import { senderStatsSchema } from "@pochimail/mailbox/model/sender-stats";
import type { Database } from "better-sqlite3-multiple-ciphers";
import type { z } from "zod";
import { decodeCursor, page } from "../shared/paging.ts";
import type { RepositoryContext } from "../shared/repository-context.ts";
import { find, guard, type Row, sqlHelpers } from "../shared/sql.ts";
import { placeholderAddress, text } from "../shared/values.ts";

// Raising only: trashed or removed mail never takes a reply away. One pass over the account.
const repliedSql = (rise: string) => `WITH mine AS MATERIALIZED (
    SELECT thread_id, max(received_at) AS at FROM message
    WHERE workspace_id = @ws AND account_id = @account AND sender_hash = @owner GROUP BY thread_id),
  replied AS MATERIALIZED (
    SELECT m.sender_hash AS hash, count(DISTINCT m.thread_id) AS n FROM message m
      JOIN mine ON mine.thread_id = m.thread_id AND m.received_at < mine.at
    WHERE m.workspace_id = @ws AND m.account_id = @account AND m.sender_hash NOT IN ('', @owner)
    GROUP BY m.sender_hash)
  UPDATE sender_stats SET replied_count = replied.n FROM replied
  WHERE workspace_id = @ws AND account_id = @account AND sender_hash = replied.hash AND ${rise}`;

const senderOf = (r: Row, context: RepositoryContext) => {
  const ws = text(r.workspace_id);
  const account = text(r.account_id);
  const hash = text(r.sender_hash);
  return senderStatsSchema.parse({
    schemaVersion: 1,
    workspaceId: ws,
    accountId: account,
    address: context.cache.ofSender(ws, account, hash).address ?? placeholderAddress(hash),
    messageCount: r.message_count,
    openedCount: r.opened_count,
    repliedCount: r.replied_count,
    lastMessageAt: r.last_message_at,
  });
};

export function createSenderRepository(db: Database, context: RepositoryContext) {
  const { all, one, run } = sqlHelpers(db);
  const { cache, senderHasher } = context;
  const firstReplies = db.prepare(repliedSql("replied_count = 0"));
  const moreReplies = db.prepare(repliedSql("replied_count < replied.n"));
  const senders = {
    countReplies: (ws: string, account: string, ownerAddress: string) =>
      guard(() => {
        const scope = { ws, account, owner: senderHasher.hash(account, ownerAddress) };
        const first = firstReplies.run(scope).changes;
        moreReplies.run(scope);
        return first;
      }),
    get: (ws: string, account: string, address: string) =>
      find("Sender", () => {
        const hash = senderHasher.hash(account, address);
        const r = one(
          "SELECT * FROM sender_stats WHERE workspace_id = ? AND account_id = ? AND sender_hash = ?",
          ws,
          account,
          hash,
        );
        return r === undefined ? undefined : senderOf(r, context);
      }),
    list: (ws: string, account: string, p: { limit: number; cursor?: string }) =>
      guard(() => {
        const after = p.cursor === undefined ? undefined : decodeCursor(p.cursor, 1)[0];
        const limit = Math.max(1, Math.floor(p.limit));
        const rows = all(
          `SELECT * FROM sender_stats WHERE workspace_id = ? AND account_id = ?
             ${after === undefined ? "" : "AND sender_hash > ?"} ORDER BY sender_hash LIMIT ?`,
          ws,
          account,
          ...(after === undefined ? [] : [after]),
          limit + 1,
        );
        return page(
          rows,
          limit,
          (r) => senderOf(r, context),
          (r) => [text(r.sender_hash)],
        );
      }),
    ofMessage: (ws: string, id: string, ownerAddress: string) =>
      find("Message", () => {
        const m = one(
          "SELECT account_id, sender_hash FROM message WHERE workspace_id = ? AND id = ?",
          ws,
          id,
        );
        if (m === undefined) return undefined;
        const account = text(m.account_id);
        const hash = text(m.sender_hash);
        if (hash === "") return { fromOwner: undefined, stats: undefined };
        const row = one(
          "SELECT * FROM sender_stats WHERE workspace_id = ? AND account_id = ? AND sender_hash = ?",
          ws,
          account,
          hash,
        );
        return {
          fromOwner: hash === senderHasher.hash(account, ownerAddress),
          stats: row === undefined ? undefined : senderOf(row, context),
        };
      }),
    upsert: (s: z.infer<typeof senderStatsSchema>) =>
      guard(() => {
        const v = senderStatsSchema.parse(s);
        const hash = senderHasher.hash(v.accountId, v.address);
        cache.rememberSender(v.workspaceId, v.accountId, hash, v.address);
        run(
          `INSERT INTO sender_stats (workspace_id, account_id, sender_hash, message_count, opened_count, replied_count, last_message_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (workspace_id, account_id, sender_hash) DO UPDATE SET message_count = excluded.message_count,
             opened_count = excluded.opened_count, replied_count = excluded.replied_count,
             last_message_at = excluded.last_message_at`,
          v.workspaceId,
          v.accountId,
          hash,
          v.messageCount,
          v.openedCount,
          v.repliedCount,
          v.lastMessageAt,
        );
      }),
  };

  return senders;
}
