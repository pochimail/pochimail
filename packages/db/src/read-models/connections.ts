import { accountIdSchema, messageIdSchema } from "@pochimail/kernel/schemas";
import { accountEventKindSchema } from "@pochimail/mailbox/policies/account-event";
import type { ConnectionReads } from "@pochimail/mailbox/ports/connection-reads";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { z } from "zod";
import { guard, sqlHelpers } from "../shared/sql.ts";

const proofRow = z.object({
  domain: z.string(),
  account_event: accountEventKindSchema,
  account_id: accountIdSchema,
  id: messageIdSchema,
  received_at: z.string(),
});

const PROOFS = `SELECT sd.domain, m.account_event, m.account_id, m.id, m.received_at
  FROM message m
    JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
      AND sd.sender_hash = m.sender_hash
  WHERE m.workspace_id = @ws AND m.account_id IN (SELECT value FROM json_each(@accounts))
    AND m.account_event IS NOT NULL
    AND sd.domain <> '' AND sd.domain NOT IN (SELECT value FROM json_each(@except))
    AND (@domain IS NULL OR sd.domain = @domain)
  ORDER BY m.received_at DESC, m.id`;

const lastRow = z.object({ domain: z.string(), last: z.string() });

const LAST_EMAILS = `SELECT sd.domain, max(m.received_at) AS last
  FROM sender_domain sd
    JOIN message m ON m.workspace_id = sd.workspace_id AND m.account_id = sd.account_id
      AND m.sender_hash = sd.sender_hash
  WHERE sd.workspace_id = @ws AND sd.account_id IN (SELECT value FROM json_each(@accounts))
    AND sd.domain IN (SELECT value FROM json_each(@domains))
  GROUP BY sd.domain`;

const summaryRow = z.object({
  emails: z.number(),
  opened: z.number(),
  last: z.string().nullable(),
});

const SUMMARY = `SELECT count(*) AS emails, coalesce(sum(m.opened), 0) AS opened,
    max(m.received_at) AS last
  FROM sender_domain sd
    JOIN message m ON m.workspace_id = sd.workspace_id AND m.account_id = sd.account_id
      AND m.sender_hash = sd.sender_hash
  WHERE sd.workspace_id = @ws AND sd.account_id IN (SELECT value FROM json_each(@accounts))
    AND sd.domain = @domain AND m.trashed IS NOT 1`;

export function connectionsOver(db: Database): ConnectionReads {
  const { all, one } = sqlHelpers(db);
  return {
    proofs: async (ws, accountIds, q) =>
      guard(() =>
        all(PROOFS, {
          ws,
          accounts: JSON.stringify(accountIds),
          except: JSON.stringify(q.exceptDomains),
          domain: q.domain ?? null,
        }).map((r) => {
          const row = proofRow.parse(r);
          return {
            domain: row.domain,
            kind: row.account_event,
            accountId: row.account_id,
            messageId: row.id,
            receivedAt: row.received_at,
          };
        }),
      ),
    summary: async (ws, accountIds, domain) =>
      guard(() => {
        const row = summaryRow.parse(
          one(SUMMARY, { ws, accounts: JSON.stringify(accountIds), domain }),
        );
        return { emails: row.emails, opened: row.opened, lastReceivedAt: row.last };
      }),
    lastEmails: async (ws, accountIds, domains) =>
      guard(
        () =>
          new Map(
            all(LAST_EMAILS, {
              ws,
              accounts: JSON.stringify(accountIds),
              domains: JSON.stringify(domains),
            }).map((r) => {
              const row = lastRow.parse(r);
              return [row.domain, row.last] as const;
            }),
          ),
      ),
  };
}
