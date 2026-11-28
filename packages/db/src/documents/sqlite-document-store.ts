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
    savedAt: r.saved_at,
  });

const candidateRow = z.object({ account_id: accountIdSchema, id: messageIdSchema });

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
          `INSERT INTO saved_document (workspace_id, account_id, message_id, part_id, sha256, destination, saved_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (workspace_id, account_id, message_id, part_id) DO UPDATE SET
             sha256 = excluded.sha256, destination = excluded.destination, saved_at = excluded.saved_at`,
          d.workspaceId,
          d.accountId,
          d.messageId,
          d.partId,
          d.sha256,
          d.destination,
          d.savedAt,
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
    candidates: (ws, accountIds, { offset, limit }) =>
      exclusive(() =>
        all(
          `SELECT m.account_id, m.id FROM signal s
           JOIN message m ON m.workspace_id = s.workspace_id AND m.id = s.message_id
           WHERE s.workspace_id = ? AND s.kind = 'has-document'
             AND m.account_id IN (SELECT value FROM json_each(?))
           ORDER BY m.received_at DESC, m.id LIMIT ? OFFSET ?`,
          ws,
          JSON.stringify(accountIds),
          limit,
          offset,
        ).map((r) => {
          const row = candidateRow.parse(r);
          return { accountId: row.account_id, messageId: row.id };
        }),
      ),
  };
}
