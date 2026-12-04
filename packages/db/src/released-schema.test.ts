import { copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { MIGRATIONS } from "./migrator.ts";
import { openStorage } from "./open-storage.ts";
import type { Storage } from "./shared/storage.ts";
import { freshPath, open } from "./test-support/storage.ts";

// One fixture per released `user_version`, written by that release and never regenerated. A release adds its own
// (see README "Released schemas"); the expected dump is what the newest build must make of it.
const FIXTURES = [{ version: 5, key: Buffer.alloc(32, 5) }] as const;
const fixtureUrl = (name: string) => new URL(`./fixtures/${name}`, import.meta.url);

/** Every table, rows sorted as JSON, so the dump is stable across runs and SQLite versions. */
function dump(storage: Storage): Record<string, string[]> {
  const tables = storage.reader
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as { name: string }[];
  return Object.fromEntries(
    tables.map(({ name }) => [
      name,
      (storage.reader.prepare(`SELECT * FROM "${name}"`).all() as object[])
        .map((row) => JSON.stringify(row))
        .sort(),
    ]),
  );
}

describe("a database written by a released build", () => {
  for (const { version, key } of FIXTURES) {
    // Guards: an upgrade that loses rows, leaves clear text, or breaks the encryption of a user's existing database.
    it(`v${version} opens with the current build: data kept, mail text gone, still encrypted`, () => {
      const path = freshPath();
      copyFileSync(fixtureUrl(`released-v${version}.db`), path);
      expect(readFileSync(path).subarray(0, 15).toString("latin1")).not.toBe("SQLite format 3");

      const storage = unwrap(openStorage(path, key));
      try {
        expect(storage.writer.pragma("user_version", { simple: true })).toBe(MIGRATIONS.length);
        const actual = dump(storage);
        const expected = JSON.parse(
          readFileSync(fixtureUrl(`released-v${version}.expected.json`), "utf8"),
        );
        expect(actual).toEqual(expected);
        expect(JSON.stringify(actual)).not.toContain("FIXTURE");
      } finally {
        storage.close();
      }
      const wrong = openStorage(path, Buffer.alloc(32, 9));
      expect(wrong.ok).toBe(false);
    });
  }

  // Guards: a database from a newer build being opened and rewritten by an older one.
  it("a database newer than the app is refused", () => {
    const path = join(freshPath());
    const storage = open(path);
    storage.writer.pragma(`user_version = ${MIGRATIONS.length + 1}`);
    storage.close();
    expect(openStorage(path, Buffer.alloc(32, 1)).ok).toBe(false);
  });
});
