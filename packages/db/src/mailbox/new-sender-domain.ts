import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { registrableDomain } from "@pochimail/mailbox/policies/registrable-domain";
import type { Database } from "better-sqlite3-multiple-ciphers";

/**
 * What a sync keeps of a sender new to the store: its registrable domain, never the address (ADR 0014 addendum). Call
 * it before the message is inserted. A sender already listed keeps its key (`s:` stays `s:`), so no row changes under
 * an open plan; the background fill gives it a domain while no section is open.
 */
export function newSenderDomainWriter(db: Database): (m: IncomingMessage, hash: string) => void {
  const insert = db.prepare(
    `INSERT INTO sender_domain (workspace_id, account_id, sender_hash, domain)
     SELECT @ws, @account, @hash, @domain
     WHERE @domain <> '' AND length(@domain) <= 255 AND NOT EXISTS (
       SELECT 1 FROM message WHERE workspace_id = @ws AND account_id = @account AND sender_hash = @hash)
     ON CONFLICT DO NOTHING`,
  );
  return (m, hash) => {
    insert.run({
      ws: m.workspaceId,
      account: m.accountId,
      hash,
      domain: registrableDomain(m.from),
    });
  };
}
