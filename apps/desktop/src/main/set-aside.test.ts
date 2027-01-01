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
import { createLogger } from "@pochimail/logger/logger";
import { expect, it } from "vitest";
import { fakeVault } from "#test-support/fake-key-vault.ts";
import { setAsideForeignData, setAsideUnsavedKeyData } from "./set-aside.ts";
import { createStorageGate } from "./storage-gate.ts";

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

const logger = createLogger({ sink: { write: () => undefined } });
const lostKeyVault = fakeVault({
  decryptStringAsync: async () => {
    throw new Error("another key wrapped this");
  },
});
const firstLaunchKilled = () => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-lost-"));
  for (const name of ["db.key", "pochimail.db"]) writeFileSync(join(directory, name), name);
  return directory;
};

// Guards: a first launch killed on Windows leaving the app blocked at every later launch.
it("starts afresh when the key was never saved and nobody had signed in", async () => {
  const directory = firstLaunchKilled();
  await setAsideUnsavedKeyData(directory, lostKeyVault, "win32", logger);
  expect(listed(directory)).toEqual(["set-aside"]);
  expect(listed(directory, "set-aside", "1")).toEqual(["db.key", "pochimail.db"]);
  const gate = createStorageGate({
    vault: lostKeyVault,
    platform: "win32",
    directory,
    databaseFile: join(directory, "pochimail.db"),
    logger,
  });
  expect(await gate.status()).toBe("ready");
});

// Guards: data with a sign-in, a readable key or another OS's data moved away.
it.each([
  ["a sign-in was stored", "win32", lostKeyVault, ["secrets.json"]],
  ["the key reads", "win32", fakeVault(), []],
  [
    "the keychain is unavailable",
    "win32",
    fakeVault({ isAsyncEncryptionAvailable: async () => false }),
    [],
  ],
  ["the system is not Windows", "darwin", lostKeyVault, []],
] as const)("leaves everything in place when %s", async (_, platform, vault, extra) => {
  const directory = firstLaunchKilled();
  for (const name of extra) writeFileSync(join(directory, name), name);
  await setAsideUnsavedKeyData(directory, vault, platform, logger);
  expect(listed(directory)).toEqual(["db.key", "pochimail.db", ...extra].sort());
});
