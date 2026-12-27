// Guards: an upgrade that drops stored domains, or marks a sender as read so the backfill never tells its flag.
import { unwrap } from "@pochimail/kernel/result";
import Database from "better-sqlite3-multiple-ciphers";
import { expect, it } from "vitest";
import { MIGRATIONS, migrate } from "./migrator.ts";

it("keeps the stored domains and leaves their account flag unknown", () => {
  const db = new Database(":memory:");
  unwrap(migrate(db, MIGRATIONS.slice(0, 19)));
  db.prepare(
    "INSERT INTO sender_domain (workspace_id, account_id, sender_hash, domain) VALUES ('w', 'a', 'h', 'bank.example')",
  ).run();

  expect(unwrap(migrate(db))).toEqual({ from: 19, to: MIGRATIONS.length });
  expect(db.prepare("SELECT domain, account_mail FROM sender_domain").all()).toEqual([
    { domain: "bank.example", account_mail: null },
  ]);
});
