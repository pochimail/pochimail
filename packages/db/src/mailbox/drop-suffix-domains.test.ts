// Guards: senders stored under a public suffix staying merged after an upgrade, or the clean-up losing a Keep.
import { unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1 } from "@pochimail/testing/fixtures";
import { expect, it } from "vitest";
import { openStorage } from "../open-storage.ts";
import { freshPath, key } from "../test-support/storage.ts";

it("drops only the domain rows that are a bare public suffix when the database opens", () => {
  const path = freshPath();
  const before = unwrap(openStorage(path, key(1)));
  const domain = before.writer.prepare("INSERT INTO sender_domain VALUES ('w', ?, ?, ?)");
  for (const [hash, name] of [
    ["a", "gouv.fr"],
    ["b", "vic.gov.au"],
    ["c", "acme.example"],
    ["d", "example.co.uk"],
  ])
    domain.run(ACCOUNT_1, hash, name);
  before.writer
    .prepare("INSERT INTO keep_rule VALUES ('w', ?, 'a', 'manual', '2026-01-01T00:00:00.000Z')")
    .run(ACCOUNT_1);
  before.close();

  const after = unwrap(openStorage(path, key(1)));
  expect(
    after.reader.prepare("SELECT sender_hash FROM sender_domain ORDER BY sender_hash").all(),
  ).toEqual([{ sender_hash: "c" }, { sender_hash: "d" }]);
  expect(after.reader.prepare("SELECT sender_hash FROM keep_rule").all()).toEqual([
    { sender_hash: "a" },
  ]);
  after.close();
});
