import type { CatalogFile } from "@pochimail/documents/model/attachment-record";
import { BASE_KINDS } from "@pochimail/documents/model/document-kind";
import type {
  AttachmentCatalog,
  CatalogFilter,
} from "@pochimail/documents/ports/attachment-catalog";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { exclusiveResult, type Storage } from "../shared/storage.ts";

const fileRow = z.object({
  account_id: accountIdSchema,
  message_id: messageIdSchema,
  part_id: z.string(),
  kind: z.enum(BASE_KINDS),
  mime_type: z.string(),
  size: z.number(),
  extension: z.string(),
  sha256: z.string().nullable(),
  received_at: z.string(),
  domain: z.string().nullable(),
  copies: z.number(),
});
const groupRow = z.object({
  key: z.string(),
  n: z.number(),
  bytes: z.number(),
  latest: z.string(),
});
const duplicateRow = z.object({ sha256: z.string(), n: z.number(), bytes: z.number() });
const factsRow = z.object({
  domain: z.string().nullable(),
  received_at: z.string(),
  mime_type: z.string(),
});

const FROM = `FROM attachment a
  JOIN message m ON m.workspace_id = a.workspace_id AND m.account_id = a.account_id AND m.id = a.message_id
  LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
    AND sd.sender_hash = m.sender_hash`;

/** The WHERE clause of a filter and its parameters; only fixed fragments are concatenated. */
function where(ws: string, filter: CatalogFilter): { sql: string; params: unknown[] } {
  const parts = ["a.workspace_id = ?", "a.account_id IN (SELECT value FROM json_each(?))"];
  const params: unknown[] = [ws, JSON.stringify(filter.accountIds)];
  if (filter.kinds !== undefined) {
    parts.push("a.kind IN (SELECT value FROM json_each(?))");
    params.push(JSON.stringify(filter.kinds));
  }
  if (filter.domain !== undefined) {
    parts.push(filter.domain === "" ? "sd.domain IS NULL" : "sd.domain = ?");
    if (filter.domain !== "") params.push(filter.domain);
  }
  if (filter.datePrefix !== undefined) {
    parts.push("substr(m.received_at, 1, length(?)) = ?");
    params.push(filter.datePrefix, filter.datePrefix);
  }
  return { sql: parts.join(" AND "), params };
}

const GROUP_KEY = {
  kind: "a.kind",
  sender: "COALESCE(sd.domain, '')",
  "date-year": "substr(m.received_at, 1, 4)",
  "date-month": "substr(m.received_at, 1, 7)",
} as const;

/** Attachment metadata on the writer connection, one statement at a time (ADR 0014 addendum). */
export function createSqliteAttachmentCatalog(storage: Storage): AttachmentCatalog {
  const { all, one, run, atomic } = sqlHelpers(storage.writer);
  const exclusive = <T>(work: () => T) => exclusiveResult(storage, async () => guard(work));
  return {
    record: (ws, accountId, messageIds, records) =>
      exclusive(
        atomic(() => {
          for (const r of records)
            run(
              `INSERT INTO attachment (workspace_id, account_id, message_id, part_id, kind, mime_type, size, extension)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (workspace_id, account_id, message_id, part_id) DO UPDATE SET
                 kind = excluded.kind, mime_type = excluded.mime_type, size = excluded.size, extension = excluded.extension`,
              ws,
              accountId,
              r.messageId,
              r.partId,
              r.kind,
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
    files: (ws, filter, { offset, limit }) =>
      exclusive(() => {
        const w = where(ws, filter);
        return all(
          `SELECT a.account_id, a.message_id, a.part_id, a.kind, a.mime_type, a.size, a.extension, a.sha256,
             m.received_at, sd.domain AS domain,
             CASE WHEN a.sha256 IS NULL THEN 1 ELSE
               (SELECT count(*) FROM attachment b WHERE b.workspace_id = a.workspace_id AND b.sha256 = a.sha256) END AS copies
           ${FROM} WHERE ${w.sql}
           ORDER BY m.received_at DESC, a.message_id, a.part_id LIMIT ? OFFSET ?`,
          ...w.params,
          limit,
          offset,
        ).map((r): CatalogFile => {
          const row = fileRow.parse(r);
          return {
            accountId: row.account_id,
            messageId: row.message_id,
            partId: row.part_id,
            kind: row.kind,
            mimeType: row.mime_type,
            sizeBytes: row.size,
            extension: row.extension,
            sha256: row.sha256,
            receivedAt: row.received_at,
            domain: row.domain,
            copies: row.copies,
          };
        });
      }),
    groups: (ws, by, filter, { offset, limit }) =>
      exclusive(() => {
        const w = where(ws, filter);
        return all(
          `SELECT ${GROUP_KEY[by]} AS key, count(*) AS n, sum(a.size) AS bytes, max(m.received_at) AS latest
           ${FROM} WHERE ${w.sql} GROUP BY key ORDER BY latest DESC, key LIMIT ? OFFSET ?`,
          ...w.params,
          limit,
          offset,
        ).map((r) => {
          const row = groupRow.parse(r);
          return { key: row.key, count: row.n, sizeBytes: row.bytes, latestAt: row.latest };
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
