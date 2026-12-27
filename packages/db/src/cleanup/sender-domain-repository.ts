import type { SenderDomainRepository } from "@pochimail/cleanup/ports/sender-domain-repository";
import type { Database } from "better-sqlite3-multiple-ciphers";
import { guard, sqlHelpers } from "../shared/sql.ts";

export function createSenderDomainRepository(db: Database): SenderDomainRepository {
  const { all, run } = sqlHelpers(db);
  return {
    of: async (ws, accountId, hashes) =>
      guard(
        () =>
          new Map(
            all(
              `SELECT sender_hash, domain FROM sender_domain WHERE workspace_id = ? AND account_id = ?
                 AND sender_hash IN (SELECT value FROM json_each(?))`,
              ws,
              accountId,
              JSON.stringify(hashes),
            ).map((r) => [String(r.sender_hash), String(r.domain)] as const),
          ),
      ),
    hashesOf: async (ws, accountId, domain) =>
      guard(() =>
        all(
          `SELECT sender_hash FROM sender_domain
           WHERE workspace_id = ? AND account_id = ? AND domain = ?`,
          ws,
          accountId,
          domain,
        ).map((r) => String(r.sender_hash)),
      ),
    record: async (ws, accountId, entries) =>
      guard(() => {
        for (const { senderHash, domain, accountMail } of entries)
          run(
            `INSERT INTO sender_domain (workspace_id, account_id, sender_hash, domain, account_mail)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (workspace_id, account_id, sender_hash)
             DO UPDATE SET domain = excluded.domain, account_mail = excluded.account_mail`,
            ws,
            accountId,
            senderHash,
            domain,
            accountMail === null ? null : Number(accountMail),
          );
      }),
  };
}
