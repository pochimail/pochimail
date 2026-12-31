import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import {
  type AttachmentCatalog,
  OTHER_TYPES,
  type OtherType,
} from "@pochimail/documents/ports/attachment-catalog";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";
import { exclusiveResult, type Storage } from "../shared/storage.ts";
import { FROM, IS_SAVED, where } from "./attachment-sql.ts";

const domainRow = z.object({ domain: z.string(), n: z.number() });
const kindRow = z.object({ kind: z.enum(DOCUMENT_KINDS), n: z.number(), saved_n: z.number() });
const typeRow = z.object({ type: z.enum(OTHER_TYPES), n: z.number() });
const hideRow = z.object({ at: z.string(), n: z.number() });
export function createSqliteAttachmentLibrary(
  storage: Storage,
): Pick<AttachmentCatalog, "kinds" | "countsByDomain" | "unreadCount" | "otherTypes"> {
  const { all, one } = sqlHelpers(storage.writer);
  const exclusive = <T>(work: () => T) => exclusiveResult(storage, async () => guard(work));
  return {
    kinds: (ws, accountIds, domain) =>
      exclusive(() => {
        const w = where(ws, { accountIds, ...(domain === undefined ? {} : { domain }) });
        return all(
          `SELECT a.document_kind AS kind, count(*) AS n, sum(${IS_SAVED}) AS saved_n
           ${FROM} WHERE ${w.sql} GROUP BY a.document_kind`,
          ...w.params,
        ).map((r) => {
          const row = kindRow.parse(r);
          return { kind: row.kind, count: row.n, saved: row.saved_n };
        });
      }),
    countsByDomain: (ws, accountIds) =>
      exclusive(() => {
        const w = where(ws, { accountIds });
        return all(
          `SELECT sd.domain AS domain, count(*) AS n
           ${FROM} WHERE ${w.sql} AND sd.domain IS NOT NULL GROUP BY sd.domain`,
          ...w.params,
        ).map((r) => {
          const row = domainRow.parse(r);
          return { domain: row.domain, count: row.n };
        });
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
