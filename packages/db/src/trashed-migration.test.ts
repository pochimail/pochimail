// Guards: an upgrade that forgets what the log says is in the Trash (the Overview and the lists would offer it again), or marks mail whose latest effect was an untrash.
import { unwrap } from "@pochimail/kernel/result";
import Database from "better-sqlite3-multiple-ciphers";
import { expect, it } from "vitest";
import { MIGRATIONS, migrate } from "./migrator.ts";

it("marks the mail whose latest executed trash effect is trash, from the log", () => {
  const db = new Database(":memory:");
  unwrap(migrate(db, MIGRATIONS.slice(0, 13)));
  const insertMessage = db.prepare(
    `INSERT INTO message (workspace_id, id, account_id, thread_id, sender_hash, received_at,
       has_list_unsubscribe, opened, topic_ids, category, ingest_seq)
     VALUES ('w', ?, 'a', 't', 'h', '2026-01-01T00:00:00.000Z', 0, 0, '[]', 'promotion', ?)`,
  );
  const insertLog = db.prepare(
    `INSERT INTO action_log (workspace_id, id, action_id, idempotency_key, outcome, command_kind, message_count, command, irreversible, at)
     VALUES ('w', ?, 'act', ?, ?, ?, 1, ?, 0, '2026-01-01T00:00:00.000Z')`,
  );
  ["m-trashed", "m-restored", "m-undone", "m-pending", "m-untouched"].forEach((id, i) => {
    insertMessage.run(id, i + 1);
  });
  const log = (n: number, outcome: string, kind: string, id: string) =>
    insertLog.run(
      `log-${n}`,
      `key-${n}`,
      outcome,
      kind,
      JSON.stringify({ kind, messageIds: [id] }),
    );
  log(1, "applied", "trash", "m-trashed");
  log(2, "applied", "trash", "m-restored");
  log(3, "applied", "untrash", "m-restored");
  log(4, "applied", "trash", "m-undone");
  log(5, "undone", "untrash", "m-undone");
  log(6, "pending", "trash", "m-pending");

  expect(unwrap(migrate(db))).toEqual({ from: 13, to: MIGRATIONS.length });
  const trashed = db.prepare("SELECT id, trashed FROM message ORDER BY ingest_seq").all();
  expect(trashed).toEqual([
    { id: "m-trashed", trashed: 1 },
    { id: "m-restored", trashed: 0 },
    { id: "m-undone", trashed: 0 },
    { id: "m-pending", trashed: null },
    { id: "m-untouched", trashed: null },
  ]);
});
