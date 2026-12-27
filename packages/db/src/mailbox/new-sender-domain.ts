import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { isAccountMail } from "@pochimail/mailbox/policies/account-mail";
import { registrableDomain } from "@pochimail/mailbox/policies/registrable-domain";
import type { Database } from "better-sqlite3-multiple-ciphers";

export function newSenderDomainWriter(db: Database): (m: IncomingMessage, hash: string) => void {
  const insert = db.prepare(
    `INSERT INTO sender_domain (workspace_id, account_id, sender_hash, domain, account_mail)
     SELECT @ws, @account, @hash, @domain, @accountMail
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
      accountMail: Number(isAccountMail(m.from)),
    });
  };
}
