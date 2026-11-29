import {
  documentId,
  type SavedDocument,
  savedDocumentSchema,
} from "@pochimail/documents/model/saved-document";
import type { DocumentIndex } from "@pochimail/documents/ports/document-index";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";
import { exclusiveResult, type Storage } from "../open-storage.ts";
import { CHUNK, guard, type Row, sqlHelpers } from "../shared/sql.ts";

const savedRow = (r: Row): SavedDocument =>
  savedDocumentSchema.parse({
    schemaVersion: 1,
    workspaceId: r.workspace_id,
    accountId: r.account_id,
    messageId: r.message_id,
    partId: r.part_id,
    sha256: r.sha256,
    destination: r.destination,
    path: r.path ?? null,
    tidyRun: r.tidy_run ?? null,
    savedAt: r.saved_at,
  });

const senderRow = z.object({
  account_id: accountIdSchema,
  sender_key: z.string(),
  domain: z.string().nullable(),
  latest_id: messageIdSchema,
  n: z.number(),
  last_at: z.string(),
  saved_n: z.number(),
});

/** The company a message belongs to when its sender's domain is known, else its sender (like the review lists). */
const GROUP_KEY =
  "CASE WHEN sd.domain IS NULL THEN 's:' || m.sender_hash ELSE 'd:' || sd.domain END";

/** Saved documents and the has-document candidates, on the writer connection, one statement at a time. */
export function createSqliteDocumentStore(storage: Storage): SavedDocumentStore & DocumentIndex {
  const { all, one, run } = sqlHelpers(storage.writer);
  const exclusive = <T>(work: () => T) => exclusiveResult(storage, async () => guard(work));
  return {
    savedFrom: (ws, accountId, messageIds) =>
      exclusive(() => {
        const saved = new Set<string>();
        for (let i = 0; i < messageIds.length; i += CHUNK)
          for (const r of all(
            `SELECT message_id, part_id FROM saved_document
             WHERE workspace_id = ? AND account_id = ? AND message_id IN (SELECT value FROM json_each(?))`,
            ws,
            accountId,
            JSON.stringify(messageIds.slice(i, i + CHUNK)),
          ))
            saved.add(documentId(String(r.message_id), String(r.part_id)));
        return saved as ReadonlySet<string>;
      }),
    findByHash: (ws, sha256) =>
      exclusive(() => {
        const row = one(
          "SELECT * FROM saved_document WHERE workspace_id = ? AND sha256 = ? LIMIT 1",
          ws,
          sha256,
        );
        return row === undefined ? null : savedRow(row);
      }),
    add: (d) =>
      exclusive(() => {
        run(
          `INSERT INTO saved_document (workspace_id, account_id, message_id, part_id, sha256, destination, path, tidy_run, saved_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (workspace_id, account_id, message_id, part_id) DO UPDATE SET
             sha256 = excluded.sha256, destination = excluded.destination, path = excluded.path,
             tidy_run = excluded.tidy_run, saved_at = excluded.saved_at`,
          d.workspaceId,
          d.accountId,
          d.messageId,
          d.partId,
          d.sha256,
          d.destination,
          d.path,
          d.tidyRun,
          d.savedAt,
        );
      }),
    atRoot: (ws, destination) =>
      exclusive(() =>
        all(
          "SELECT * FROM saved_document WHERE workspace_id = ? AND destination = ? AND (path IS NULL OR instr(path, '/') = 0)",
          ws,
          destination,
        ).map(savedRow),
      ),
    ofTidyRun: (ws, run) =>
      exclusive(() =>
        all("SELECT * FROM saved_document WHERE workspace_id = ? AND tidy_run = ?", ws, run).map(
          savedRow,
        ),
      ),
    relocate: (ws, key, move) =>
      exclusive(() => {
        run(
          `UPDATE saved_document SET path = ?, tidy_run = ?
           WHERE workspace_id = ? AND account_id = ? AND message_id = ? AND part_id = ?`,
          move.path,
          move.tidyRun,
          ws,
          key.accountId,
          key.messageId,
          key.partId,
        );
      }),
    lastDestination: (ws) =>
      exclusive(() => {
        const row = one(
          "SELECT destination FROM saved_document WHERE workspace_id = ? ORDER BY saved_at DESC, rowid DESC LIMIT 1",
          ws,
        );
        return row === undefined ? null : String(row.destination);
      }),
    senders: (ws, accountIds, { offset, limit }) =>
      exclusive(() =>
        all(
          `SELECT m.account_id AS account_id, ${GROUP_KEY} AS sender_key, sd.domain AS domain, m.id AS latest_id,
             count(*) AS n, max(m.received_at) AS last_at,
             sum(EXISTS (SELECT 1 FROM saved_document d
               WHERE d.workspace_id = m.workspace_id AND d.account_id = m.account_id
                 AND d.message_id = m.id)) AS saved_n
           FROM signal s
           JOIN message m ON m.workspace_id = s.workspace_id AND m.id = s.message_id
           LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
             AND sd.sender_hash = m.sender_hash
           WHERE s.workspace_id = ? AND s.kind = 'has-document'
             AND m.account_id IN (SELECT value FROM json_each(?))
           GROUP BY m.account_id, sender_key
           ORDER BY last_at DESC, m.account_id, sender_key LIMIT ? OFFSET ?`,
          ws,
          JSON.stringify(accountIds),
          limit,
          offset,
        ).map((r) => {
          const row = senderRow.parse(r);
          return {
            accountId: row.account_id,
            senderKey: row.sender_key,
            domain: row.domain,
            latestMessageId: row.latest_id,
            count: row.n,
            lastReceivedAt: row.last_at,
            saved: row.saved_n === row.n,
          };
        }),
      ),
    messageIdsOfSender: (ws, accountId, senderKey, limit) =>
      exclusive(() =>
        all(
          `SELECT m.id AS id FROM signal s
           JOIN message m ON m.workspace_id = s.workspace_id AND m.id = s.message_id
           LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
             AND sd.sender_hash = m.sender_hash
           WHERE s.workspace_id = ? AND s.kind = 'has-document'
             AND m.account_id = ? AND ${GROUP_KEY} = ?
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          senderKey,
          limit,
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
  };
}
