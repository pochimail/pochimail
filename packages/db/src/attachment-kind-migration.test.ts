// Guards: an upgrade that leaves attachments read before kinds existed without a kind forever (the Documents cards would stay empty), or reads again messages with nothing to tell.
import { unwrap } from "@pochimail/kernel/result";
import Database from "better-sqlite3-multiple-ciphers";
import { expect, it } from "vitest";
import { MIGRATIONS, migrate } from "./migrator.ts";

it("marks the messages of stored attachments unread so their kinds are told, and keeps the rest read", () => {
  const db = new Database(":memory:");
  unwrap(migrate(db, MIGRATIONS.slice(0, 14)));
  const scanned = db.prepare(
    "INSERT INTO attachment_scan (workspace_id, account_id, message_id) VALUES ('w', 'a', ?)",
  );
  const attached = db.prepare(
    `INSERT INTO attachment (workspace_id, account_id, message_id, part_id, kind, mime_type, size, extension, sha256)
     VALUES ('w', 'a', ?, '1', 'pdf', 'application/pdf', 10, 'pdf', ?)`,
  );
  scanned.run("m-with-file");
  scanned.run("m-without-file");
  attached.run("m-with-file", "a".repeat(64));

  expect(unwrap(migrate(db))).toEqual({ from: 14, to: MIGRATIONS.length });
  expect(db.prepare("SELECT message_id FROM attachment_scan").all()).toEqual([
    { message_id: "m-without-file" },
  ]);
  expect(db.prepare("SELECT document_kind, sha256 FROM attachment").all()).toEqual([
    { document_kind: null, sha256: "a".repeat(64) },
  ]);
});
