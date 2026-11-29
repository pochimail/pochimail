import { expect, it } from "vitest";
import { migrationHash, shippedMigrationProblems } from "./shipped-migrations.ts";

const shipped = { "0001_core.sql": migrationHash("CREATE TABLE a (x TEXT);\n") };

// Guards: an edited past migration that new installs run differently from every upgraded database.
it("passes an unchanged shipped migration, whatever its line endings, and ignores newer files", () => {
  const files = { "0001_core.sql": "CREATE TABLE a (x TEXT);\r\n", "0002_new.sql": "anything" };
  expect(shippedMigrationProblems(shipped, files)).toEqual([]);
});

// Guards: the CI check staying green after a released migration is edited or deleted.
it("names an edited or missing shipped migration", () => {
  expect(
    shippedMigrationProblems(shipped, { "0001_core.sql": "CREATE TABLE a (y TEXT);\n" }),
  ).toEqual([
    "0001_core.sql was shipped and has changed: add a new migration instead of editing a released one",
  ]);
  expect(shippedMigrationProblems(shipped, {})).toEqual([
    "0001_core.sql was shipped and is missing: a released database already ran it",
  ]);
});
