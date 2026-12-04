import {
  documentId,
  type SavedDocument,
  savedDocumentSchema,
} from "@pochimail/documents/model/saved-document";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import { CHUNK, guard, type Row, sqlHelpers } from "../shared/sql.ts";
import { exclusiveResult, type Storage } from "../shared/storage.ts";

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

/** Saved documents, on the writer connection, one statement at a time. */
export function createSqliteDocumentStore(storage: Storage): SavedDocumentStore {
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
    get: (ws, key) =>
      exclusive(() => {
        const row = one(
          `SELECT * FROM saved_document
           WHERE workspace_id = ? AND account_id = ? AND message_id = ? AND part_id = ?`,
          ws,
          key.accountId,
          key.messageId,
          key.partId,
        );
        return row === undefined ? null : savedRow(row);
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
          "SELECT * FROM saved_document WHERE workspace_id = ? AND destination = ? AND path IS NULL",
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
  };
}
