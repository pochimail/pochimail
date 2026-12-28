import type { ServiceReads } from "@pochimail/cleanup/ports/service-reads";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const labels = z.string().transform((list) => list.split(",").sort());
const tally = z
  .string()
  .transform((json): unknown => JSON.parse(json))
  .pipe(z.record(z.string(), z.number()));

const serviceRow = z.object({
  domain: z.string(),
  emails: z.number(),
  all_sure: z.number(),
  account_mail: z.number(),
  categories: labels,
  documents: tally.nullable(),
  years: tally,
  first_at: z.string(),
  last_at: z.string(),
  // "date|account|message": the date leads, so the largest is the newest email.
  newest: z
    .string()
    .transform((key) => key.split("|"))
    .pipe(z.tuple([z.string(), accountIdSchema, messageIdSchema])),
});

const SERVICES = `WITH documents AS MATERIALIZED (
    SELECT domain, json_group_object(document_kind, n) AS counts FROM (
    SELECT sd.domain, a.document_kind, count(*) AS n
    FROM attachment a
      JOIN message m ON m.workspace_id = a.workspace_id AND m.account_id = a.account_id
        AND m.id = a.message_id
      JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
        AND sd.sender_hash = m.sender_hash
    WHERE a.workspace_id = @ws AND a.account_id IN (SELECT value FROM json_each(@accounts))
      AND a.document_kind IS NOT NULL AND a.hidden_at IS NULL
    GROUP BY sd.domain, a.document_kind)
    GROUP BY domain),
  years AS MATERIALIZED (
    SELECT domain, json_group_object(year, n) AS counts FROM (
    SELECT sd.domain, substr(m.received_at, 1, 4) AS year, count(*) AS n
    FROM message m
      JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
        AND sd.sender_hash = m.sender_hash
    WHERE m.workspace_id = @ws AND m.account_id IN (SELECT value FROM json_each(@accounts))
    GROUP BY sd.domain, year)
    GROUP BY domain),
  services AS MATERIALIZED (
    SELECT sd.domain, count(*) AS emails,
      min(coalesce(d.confidence >= ${UNSURE_BELOW}, 0)) AS all_sure,
      max(coalesce(sd.account_mail, 0)) AS account_mail,
      group_concat(DISTINCT m.category) AS categories,
      min(m.received_at) AS first_at, max(m.received_at) AS last_at,
      max(m.received_at || '|' || m.account_id || '|' || m.id) AS newest
    FROM message m
      JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
        AND sd.sender_hash = m.sender_hash
      LEFT JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
    WHERE m.workspace_id = @ws AND m.account_id IN (SELECT value FROM json_each(@accounts))
      AND sd.domain <> '' AND sd.domain NOT IN (SELECT value FROM json_each(@except))
    GROUP BY sd.domain)
  SELECT services.*, documents.counts AS documents, years.counts AS years
  FROM services
    JOIN years ON years.domain = services.domain
    LEFT JOIN documents ON documents.domain = services.domain
  ORDER BY services.domain`;

export function servicesOver(db: Database): ServiceReads {
  const { all } = sqlHelpers(db);
  return {
    services: async (ws, accountIds, q) =>
      guard(() =>
        all(SERVICES, {
          ws,
          accounts: JSON.stringify(accountIds),
          except: JSON.stringify(q.exceptDomains),
        }).map((r) => {
          const row = serviceRow.parse(r);
          const [, accountId, messageId] = row.newest;
          return {
            domain: row.domain,
            emails: row.emails,
            allSure: row.all_sure === 1,
            accountMail: row.account_mail === 1,
            categories: row.categories,
            documents: row.documents ?? {},
            years: row.years,
            firstReceivedAt: row.first_at,
            lastReceivedAt: row.last_at,
            newest: { accountId, messageId },
          };
        }),
      ),
  };
}
