import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { setAsideForeignData } from "./set-aside.ts";

const OLD = ["db.key", "pochimail.db", "pochimail.db-wal", "secrets.json"];
const foreign = (key: Buffer) => key.toString().startsWith("old");
const profile = (generation = "old") => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-aside-"));
  for (const name of OLD) writeFileSync(join(directory, name), `${generation} ${name}`);
  writeFileSync(join(directory, "notes.txt"), "stays");
  return directory;
};
const listed = (...path: string[]) => readdirSync(join(...path)).sort();
const text = (...path: string[]) => readFileSync(join(...path), "utf8");

// Guards: old data deleted or changed, or an earlier copy overwritten by a later one.
it("moves old data aside, each time into its own copy", () => {
  const directory = profile();
  setAsideForeignData(directory, "db.key", foreign);
  expect(listed(directory)).toEqual(["notes.txt", "reconnect-needed", "set-aside"]);
  for (const name of OLD) expect(text(directory, "set-aside", "1", name)).toBe(`old ${name}`);
  for (const name of OLD) writeFileSync(join(directory, name), `old again ${name}`);
  setAsideForeignData(directory, "db.key", foreign);
  expect(text(directory, "set-aside", "1", "db.key")).toBe("old db.key");
  expect(text(directory, "set-aside", "2", "db.key")).toBe("old again db.key");
});

// Guards: a crash halfway leaving data split, lost, or opened as a fresh start.
it("finishes a move that stopped halfway, before or after the key", () => {
  const before = profile();
  mkdirSync(join(before, "set-aside", "partial"), { recursive: true });
  writeFileSync(join(before, "set-aside", "partial", "pochimail.db"), "moved first");
  rmSync(join(before, "pochimail.db"));
  setAsideForeignData(before, "db.key", foreign);
  expect(listed(before, "set-aside", "1")).toEqual([...OLD].sort());

  const after = mkdtempSync(join(tmpdir(), "pochimail-aside-"));
  mkdirSync(join(after, "set-aside", "partial"), { recursive: true });
  setAsideForeignData(after, "db.key", foreign);
  expect(listed(after, "set-aside")).toEqual(["1"]);
  expect(existsSync(join(after, "reconnect-needed"))).toBe(true);
});

// Guards: this version's data, or a key that cannot be read, taken for old data.
it("moves nothing it does not know to be old", () => {
  const current = profile("new");
  setAsideForeignData(current, "db.key", foreign);
  expect(listed(current)).toEqual([...OLD, "notes.txt"].sort());

  const unreadable = profile();
  chmodSync(join(unreadable, "db.key"), 0o000);
  if (process.platform === "win32" || process.getuid?.() === 0) return;
  expect(() => setAsideForeignData(unreadable, "db.key", foreign)).not.toThrow();
  expect(listed(unreadable)).toEqual([...OLD, "notes.txt"].sort());
});
