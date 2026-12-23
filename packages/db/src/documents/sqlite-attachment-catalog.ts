import type { CatalogFile } from "@pochimail/documents/model/attachment-record";
import { BASE_KINDS, DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import type { AttachmentCatalog } from "@pochimail/documents/ports/attachment-catalog";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { exclusiveResult, type Storage } from "../shared/storage.ts";
import { FROM, IS_SAVED, where } from "./attachment-sql.ts";
import { createSqliteAttachmentLibrary } from "./sqlite-attachment-library.ts";

const fileRow = z.object({
  account_id: accountIdSchema,
  message_id: messageIdSchema,
  part_id: z.string(),
  kind: z.enum(BASE_KINDS),
  document_kind: z.enum(DOCUMENT_KINDS),
  mime_type: z.string(),
  size: z.number(),
  extension: z.string(),
  sha256: z.string().nullable(),
  received_at: z.string(),
  domain: z.string().nullable(),
  copies: z.number(),
  saved: z.number(),
});
const duplicateRow = z.object({ sha256: z.string(), n: z.number(), bytes: z.number() });
const factsRow = z.object({
  domain: z.string().nullable(),
  received_at: z.string(),
  mime_type: z.string(),
});

export function createSqliteAttachmentCatalog(storage: Storage): AttachmentCatalog {
  const { all, one, run, atomic } = sqlHelpers(storage.writer);
  const exclusive = <T>(work: () => T) => exclusiveResult(storage, async () => guard(work));
  return {
    ...createSqliteAttachmentLibrary(storage),
    record: (ws, accountId, messageIds, records) =>
      exclusive(
        atomic(() => {
          for (const r of records)
            run(
              `INSERT INTO attachment (workspace_id, account_id, message_id, part_id, kind, document_kind, mime_type, size, extension)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (workspace_id, account_id, message_id, part_id) DO UPDATE SET
                 kind = excluded.kind, document_kind = excluded.document_kind, mime_type = excluded.mime_type,
                 size = excluded.size, extension = excluded.extension`,
              ws,
              accountId,
              r.messageId,
              r.partId,
              r.kind,
              r.documentKind,
              r.mimeType,
              r.sizeBytes,
              r.extension,
            );
          for (const id of messageIds)
            run(
              "INSERT OR IGNORE INTO attachment_scan (workspace_id, account_id, message_id) VALUES (?, ?, ?)",
              ws,
              accountId,
              id,
            );
        }),
      ),
    unread: (ws, accountId, limit) =>
      exclusive(() =>
        all(
          `SELECT m.id AS id FROM signal s
           JOIN message m ON m.workspace_id = s.workspace_id AND m.id = s.message_id
           WHERE s.workspace_id = ? AND s.kind = 'has-document' AND m.account_id = ?
             AND NOT EXISTS (SELECT 1 FROM attachment_scan c
               WHERE c.workspace_id = m.workspace_id AND c.account_id = m.account_id AND c.message_id = m.id)
           ORDER BY m.received_at DESC, m.id LIMIT ?`,
          ws,
          accountId,
          limit,
        ).map((r) => messageIdSchema.parse(r.id)),
      ),
    setHash: (ws, accountId, messageId, partId, sha256) =>
      exclusive(() => {
        run(
          `UPDATE attachment SET sha256 = ? WHERE workspace_id = ? AND account_id = ? AND message_id = ? AND part_id = ?`,
          sha256,
          ws,
          accountId,
          messageId,
          partId,
        );
      }),
    files: (ws, filter, { offset, limit, after }) =>
      exclusive(() => {
        const w = where(ws, filter);
        const start =
          after === undefined
            ? { sql: "", params: [] }
            : {
                sql: " AND (m.received_at < ? OR (m.received_at = ? AND (a.account_id, a.message_id, a.part_id) > (?, ?, ?)))",
                params: [
                  after.receivedAt,
                  after.receivedAt,
                  after.accountId,
                  after.messageId,
                  after.partId,
                ],
              };
        return all(
          `SELECT a.account_id, a.message_id, a.part_id, a.kind, a.document_kind, a.mime_type, a.size, a.extension, a.sha256,
             m.received_at, sd.domain AS domain,
             CASE WHEN a.sha256 IS NULL THEN 1 ELSE
               (SELECT count(*) FROM attachment b WHERE b.workspace_id = a.workspace_id AND b.sha256 = a.sha256) END AS copies,
             ${IS_SAVED} AS saved
           ${FROM} WHERE ${w.sql}${start.sql}
           ORDER BY m.received_at DESC, a.account_id, a.message_id, a.part_id LIMIT ? OFFSET ?`,
          ...w.params,
          ...start.params,
          limit,
          offset,
        ).map((r): CatalogFile => {
          const row = fileRow.parse(r);
          return {
            accountId: row.account_id,
            messageId: row.message_id,
            partId: row.part_id,
            kind: row.kind,
            documentKind: row.document_kind,
            mimeType: row.mime_type,
            sizeBytes: row.size,
            extension: row.extension,
            sha256: row.sha256,
            receivedAt: row.received_at,
            domain: row.domain,
            copies: row.copies,
            saved: row.saved === 1,
          };
        });
      }),
    duplicates: (ws, accountIds, { offset, limit }) =>
      exclusive(() =>
        all(
          `SELECT sha256, count(*) AS n, sum(size) AS bytes FROM attachment
           WHERE workspace_id = ? AND sha256 IS NOT NULL AND account_id IN (SELECT value FROM json_each(?))
           GROUP BY sha256 HAVING count(*) > 1 ORDER BY bytes DESC, sha256 LIMIT ? OFFSET ?`,
          ws,
          JSON.stringify(accountIds),
          limit,
          offset,
        ).map((r) => {
          const row = duplicateRow.parse(r);
          return { sha256: row.sha256, count: row.n, sizeBytes: row.bytes };
        }),
      ),
    hideSmallPictures: (ws, accountIds, smallBelow, at) =>
      exclusive(
        () =>
          run(
            `UPDATE attachment SET hidden_at = ?
             WHERE workspace_id = ? AND account_id IN (SELECT value FROM json_each(?))
               AND document_kind = 'other' AND kind = 'image' AND size < ? AND hidden_at IS NULL`,
            at,
            ws,
            JSON.stringify(accountIds),
            smallBelow,
          ).changes,
      ),
    showHidden: (ws, accountIds, at) =>
      exclusive(
        () =>
          run(
            `UPDATE attachment SET hidden_at = NULL
             WHERE workspace_id = ? AND account_id IN (SELECT value FROM json_each(?)) AND hidden_at = ?`,
            ws,
            JSON.stringify(accountIds),
            at,
          ).changes,
      ),
    factsOf: (ws, accountId, messageId, partId) =>
      exclusive(() => {
        const row = one(
          `SELECT sd.domain AS domain, m.received_at AS received_at, COALESCE(a.mime_type, '') AS mime_type
           FROM message m
           LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
             AND sd.sender_hash = m.sender_hash
           LEFT JOIN attachment a ON a.workspace_id = m.workspace_id AND a.account_id = m.account_id
             AND a.message_id = m.id AND a.part_id = ?
           WHERE m.workspace_id = ? AND m.account_id = ? AND m.id = ?`,
          partId,
          ws,
          accountId,
          messageId,
        );
        if (row === undefined) return null;
        const facts = factsRow.parse(row);
        return {
          domain: facts.domain,
          receivedAt: facts.received_at,
          mimeType: facts.mime_type === "" ? null : facts.mime_type,
        };
      }),
  };
}
