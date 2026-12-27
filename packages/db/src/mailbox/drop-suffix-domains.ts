import { isPublicSuffix } from "@pochimail/mailbox/policies/registrable-domain";
import type { Database } from "better-sqlite3-multiple-ciphers";

export function dropSuffixDomains(db: Database): void {
  db.function("is_public_suffix", (domain) => Number(isPublicSuffix(String(domain))));
  db.prepare("DELETE FROM sender_domain WHERE is_public_suffix(domain)").run();
}
