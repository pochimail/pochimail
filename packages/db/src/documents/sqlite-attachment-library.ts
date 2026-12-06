import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import { documentId } from "@pochimail/documents/model/saved-document";
import {
  type AttachmentCatalog,
  type CatalogIssuer,
  OTHER_TYPES,
  type OtherType,
} from "@pochimail/documents/ports/attachment-catalog";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { exclusiveResult, type Storage } from "../shared/storage.ts";
import { FROM, IS_SAVED, where } from "./attachment-sql.ts";

const kindRow = z.object({ kind: z.enum(DOCUMENT_KINDS), n: z.number(), saved_n: z.number() });
const yearRow = z.object({ year: z.string(), n: z.number() });
const typeRow = z.object({ type: z.enum(OTHER_TYPES), n: z.number() });
const hideRow = z.object({ at: z.string(), n: z.number() });
const MONTH_KEYS = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
] as const;
const issuerRow = z
  .object({
    domain: z.string(),
    n: z.number(),
    saved_n: z.number(),
    bytes: z.number(),
    account_id: accountIdSchema,
    message_id: messageIdSchema,
  })
  .catchall(z.unknown());
const previewRow = z.object({
  domain: z.string(),
  account_id: accountIdSchema,
  message_id: z.string(),
  part_id: z.string(),
});

/** Per month of the year: how many documents, and how many of them are saved. Fixed fragments only. */
const MONTH_SUMS = MONTH_KEYS.map(
  (month) =>
    `sum(month = '${month}') AS c${month}, sum(month = '${month}' AND is_saved) AS s${month}`,
).join(", ");

/** The reads behind the Documents cards and month strips: counts from the stored attachments alone, one aggregate each. */
export function createSqliteAttachmentLibrary(
  storage: Storage,
): Pick<AttachmentCatalog, "kinds" | "years" | "issuers" | "unreadCount" | "otherTypes"> {
  const { all, one } = sqlHelpers(storage.writer);
  const exclusive = <T>(work: () => T) => exclusiveResult(storage, async () => guard(work));
  return {
    kinds: (ws, accountIds) =>
      exclusive(() => {
        const w = where(ws, { accountIds });
        return all(
          `SELECT a.document_kind AS kind, count(*) AS n, sum(${IS_SAVED}) AS saved_n
           ${FROM} WHERE ${w.sql} GROUP BY a.document_kind`,
          ...w.params,
        ).map((r) => {
          const row = kindRow.parse(r);
          return { kind: row.kind, count: row.n, saved: row.saved_n };
        });
      }),
    years: (ws, accountIds, kind) =>
      exclusive(() => {
        const w = where(ws, { accountIds, documentKinds: [kind] });
        return all(
          `SELECT substr(m.received_at, 1, 4) AS year, count(*) AS n
           ${FROM} WHERE ${w.sql} GROUP BY year ORDER BY year DESC`,
          ...w.params,
        ).map((r) => {
          const row = yearRow.parse(r);
          return { year: row.year, count: row.n };
        });
      }),
    issuers: (ws, query, { offset, limit }) =>
      exclusive(() => {
        const w = where(ws, {
          accountIds: query.accountIds,
          documentKinds: [query.kind],
          datePrefix: query.year,
        });
        const found = all(
          `WITH base AS (
             SELECT a.account_id AS account_id, a.message_id AS message_id, m.received_at AS received_at,
               a.size AS size,
               COALESCE(sd.domain, '') AS domain, substr(m.received_at, 6, 2) AS month, ${IS_SAVED} AS is_saved
             ${FROM} WHERE ${w.sql})
           SELECT domain, count(*) AS n, sum(is_saved) AS saved_n, sum(size) AS bytes, max(received_at) AS latest, account_id, message_id,
             ${MONTH_SUMS}
           FROM base GROUP BY domain ORDER BY latest DESC, domain LIMIT ? OFFSET ?`,
          ...w.params,
          limit,
          offset,
        ).map((r) => issuerRow.parse(r));
        const previews = new Map(
          all(
            `SELECT domain, account_id, message_id, part_id FROM (
               SELECT COALESCE(sd.domain, '') AS domain, a.account_id AS account_id, a.message_id AS message_id,
                 a.part_id AS part_id, row_number() OVER (PARTITION BY COALESCE(sd.domain, '')
                   ORDER BY m.received_at DESC, a.message_id, a.part_id) AS rn
               ${FROM}
               JOIN saved_document d ON d.workspace_id = a.workspace_id AND d.account_id = a.account_id
                 AND d.message_id = a.message_id AND d.part_id = a.part_id AND d.path IS NOT NULL
               WHERE ${w.sql} AND a.kind = 'image'
                 AND COALESCE(sd.domain, '') IN (SELECT value FROM json_each(?))
             ) WHERE rn = 1`,
            ...w.params,
            JSON.stringify(found.map((row) => row.domain)),
          ).map((r) => {
            const row = previewRow.parse(r);
            return [
              row.domain,
              { accountId: row.account_id, id: documentId(row.message_id, row.part_id) },
            ];
          }),
        );
        return found.map(
          (row): CatalogIssuer => ({
            domain: row.domain,
            count: row.n,
            saved: row.saved_n,
            bytes: row.bytes,
            months: MONTH_KEYS.map((month) => ({
              count: Number(row[`c${month}`] ?? 0),
              saved: Number(row[`s${month}`] ?? 0),
            })),
            newest: { accountId: row.account_id, messageId: row.message_id },
            preview: previews.get(row.domain) ?? null,
          }),
        );
      }),
    otherTypes: (ws, accountIds, smallBelow) =>
      exclusive(() => {
        const w = where(ws, { accountIds, documentKinds: ["other"] });
        const counts = Object.fromEntries(OTHER_TYPES.map((type) => [type, 0])) as Record<
          OtherType,
          number
        >;
        for (const r of all(
          `SELECT CASE WHEN a.kind = 'image' AND a.size < ? THEN 'small-picture' ELSE a.kind END AS type,
             count(*) AS n
           ${FROM} WHERE ${w.sql} GROUP BY type`,
          smallBelow,
          ...w.params,
        )) {
          const row = typeRow.parse(r);
          counts[row.type] = row.n;
        }
        const hides = all(
          `SELECT hidden_at AS at, count(*) AS n FROM attachment
           WHERE workspace_id = ? AND account_id IN (SELECT value FROM json_each(?)) AND hidden_at IS NOT NULL
           GROUP BY hidden_at ORDER BY hidden_at DESC`,
          ws,
          JSON.stringify(accountIds),
        ).map((r) => hideRow.parse(r));
        const [last] = hides;
        return {
          counts,
          hidden: hides.reduce((total, hide) => total + hide.n, 0),
          lastHide: last === undefined ? null : { at: last.at, count: last.n },
        };
      }),
    unreadCount: (ws, accountIds) =>
      exclusive(() => {
        const row = one(
          `SELECT count(*) AS n FROM signal s
           JOIN message m ON m.workspace_id = s.workspace_id AND m.id = s.message_id
           WHERE s.workspace_id = ? AND s.kind = 'has-document'
             AND m.account_id IN (SELECT value FROM json_each(?))
             AND NOT EXISTS (SELECT 1 FROM attachment_scan c
               WHERE c.workspace_id = m.workspace_id AND c.account_id = m.account_id AND c.message_id = m.id)`,
          ws,
          JSON.stringify(accountIds),
        );
        return z.object({ n: z.number() }).parse(row).n;
      }),
  };
}
