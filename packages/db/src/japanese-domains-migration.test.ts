// Guards: an upgrade that leaves Japanese senders merged under a prefecture or city, or drops the domains that were right.
import { unwrap } from "@pochimail/kernel/result";
import Database from "better-sqlite3-multiple-ciphers";
import { expect, it } from "vitest";
import { MIGRATIONS, migrate } from "./migrator.ts";

it("removes the domains stored as a Japanese area so the backfill reads those senders again", () => {
  const db = new Database(":memory:");
  unwrap(migrate(db, MIGRATIONS.slice(0, 18)));
  const insert = db.prepare(
    "INSERT INTO sender_domain (workspace_id, account_id, sender_hash, domain) VALUES ('w', 'a', ?, ?)",
  );
  const merged = ["tokyo.jp", "kanagawa.jp", "kobe.jp"];
  const right = ["mof.go.jp", "osaka.lg.jp", "example.co.jp", "impots.gouv.fr", "tokyo.com"];
  [...merged, ...right].forEach((domain, i) => {
    insert.run(`h${i}`, domain);
  });

  expect(unwrap(migrate(db))).toEqual({ from: 18, to: MIGRATIONS.length });
  expect(db.prepare("SELECT domain FROM sender_domain ORDER BY rowid").pluck().all()).toEqual(
    right,
  );
});
