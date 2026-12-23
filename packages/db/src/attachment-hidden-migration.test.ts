// Guards: an upgrade that rewrites or hides a user's attachments, or takes long on a large library.
import { unwrap } from "@pochimail/kernel/result";
import Database from "better-sqlite3-multiple-ciphers";
import { expect, it } from "vitest";
import { MIGRATIONS, migrate } from "./migrator.ts";

const ROWS = 100_000;

it("adds the hidden date to 100k attachments in well under a second, every one still shown", () => {
  const db = new Database(":memory:");
  unwrap(migrate(db, MIGRATIONS.slice(0, 15)));
  db.prepare(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO attachment (workspace_id, account_id, message_id, part_id, kind, document_kind, mime_type, size, extension)
     SELECT 'w', 'a', 'm' || i, '1', 'image', 'other', 'image/png', 4000, 'png' FROM n`,
  ).run(ROWS);

  const start = performance.now();
  expect(unwrap(migrate(db))).toEqual({ from: 15, to: MIGRATIONS.length });
  expect(performance.now() - start).toBeLessThan(1_000);
  expect(
    db.prepare("SELECT count(*) AS n, count(hidden_at) AS hidden FROM attachment").get(),
  ).toEqual({ n: ROWS, hidden: 0 });
});
