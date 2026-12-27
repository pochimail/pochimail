import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLogger, type LogRecord } from "@pochimail/logger/logger";
import { describe, expect, it, vi } from "vitest";
import { basicTextVault, fakeVault } from "#test-support/fake-key-vault.ts";
import { createStorageGate } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

vi.setConfig({ testTimeout: 60_000 });

const setup = (vault: KeyVault = basicTextVault(), platform: NodeJS.Platform = "linux") => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-gate-"));
  const records: LogRecord[] = [];
  const open = (dir = directory) =>
    createStorageGate({
      vault,
      platform,
      directory: dir,
      databaseFile: join(dir, "pochimail.db"),
      logger: createLogger({ sink: { write: (record) => records.push(record) } }),
    });
  let first: ReturnType<typeof open> | undefined;
  return {
    directory,
    records,
    open,
    // Lazy: a gate reads the folder as soon as it exists.
    get gate() {
      first ??= open();
      return first;
    },
  };
};
const filesIn = (directory: string) => readdirSync(directory).sort();
const keyOf = async (gate: ReturnType<typeof setup>["gate"]) => {
  const loaded = await gate.key();
  if (!loaded.ok || loaded.value === undefined) throw new Error("expected a key");
  return loaded.value;
};
describe("storage gate: basic-text", () => {
  // Guards: a question on a computer with no password manager, or a key file others can read.
  it("makes its own key in a private file, without asking, and reuses it", async () => {
    const first = setup();
    expect(await first.gate.status()).toBe("ready");
    const key = await keyOf(first.gate);
    expect(filesIn(first.directory)).toEqual(["db.key.plain", "storage-protection.json"]);
    if (process.platform !== "win32")
      expect(statSync(join(first.directory, "db.key.plain")).mode & 0o777).toBe(0o600);
    expect(await keyOf(first.open())).toEqual(key);
  });

  // Guards: minting a key over an existing database (orphaning its data) when the choice file was lost.
  it("blocks when a database exists without any choice", async () => {
    const { open, directory } = setup();
    writeFileSync(join(directory, "pochimail.db"), "existing encrypted data");
    const gate = open();
    expect(await gate.status()).toBe("blocked");
    const result = await gate.key();
    expect(result.ok ? undefined : result.error.reason).toBe("key-missing-database-exists");
    expect(filesIn(directory)).toEqual(["pochimail.db"]);
  });

  // Guards: a new key over passphrase data that could not be set aside.
  it("blocks while passphrase data is still in place", async () => {
    const { open, directory } = setup();
    writeFileSync(join(directory, "storage-protection.json"), '{"mode":"passphrase"}');
    expect(await open().status()).toBe("blocked");
    expect(filesIn(directory)).toEqual(["storage-protection.json"]);
  });

  // Guards: a damaged choice file being read as "no choice yet", which would mint a new key.
  it("fails loudly when the choice file is damaged", async () => {
    const { directory, open } = setup();
    writeFileSync(join(directory, "storage-protection.json"), '{"mode":');
    const damaged = open();
    expect(await damaged.status()).toBe("blocked");
    const result = await damaged.key();
    expect(result.ok ? undefined : result.error.reason).toBe("choice-file-invalid");
  });

  // Guards: a missing or invalid unprotected key file starting the app on a fresh key.
  it("blocks when the unprotected key file is invalid", async () => {
    const { directory, open } = setup();
    await open().status();
    writeFileSync(join(directory, "db.key.plain"), "not a key");
    expect(await open().status()).toBe("blocked");
  });

  // Guards: two windows sharing one buffer, so zeroing it for one worker start breaks the next.
  it("hands out a fresh copy of the key each time and wipes what it holds on dispose", async () => {
    const { gate } = setup();
    const first = await keyOf(gate);
    first.fill(0);
    const second = await keyOf(gate);
    expect(second.some((byte) => byte !== 0)).toBe(true);
    gate.dispose();
    expect((await keyOf(gate)).every((byte) => byte === 0)).toBe(true);
  });
});

describe("storage gate: os-keychain", () => {
  // Guards: a choice file appearing where the OS keychain already protects the key.
  it.each([
    ["darwin", fakeVault()],
    ["win32", fakeVault()],
    ["linux", fakeVault({ getSelectedStorageBackend: () => "gnome_libsecret" })],
  ] as const)("on %s and keeps the key wrapped by the keychain", async (platform, vault) => {
    const { gate, directory } = setup(vault, platform);
    expect(await gate.status()).toBe("ready");
    const key = await keyOf(gate);
    expect(filesIn(directory)).toEqual(["db.key"]);
    expect(readFileSync(join(directory, "db.key"), "utf8").startsWith("wrapped:")).toBe(true);
    expect(await keyOf(setup(vault, platform).open(directory))).toEqual(key);
  });

  // Guards: an unreadable keychain key file leaving the person with a blank, unexplained window.
  it("blocks when the wrapped key file is invalid", async () => {
    const { directory, open } = setup(fakeVault(), "darwin");
    writeFileSync(join(directory, "db.key"), "garbage");
    expect(await open().status()).toBe("blocked");
  });

  // Guards: a refused or missing keychain reported as ready, so the app looks fine and has no database.
  it.each([
    ["is unavailable", fakeVault({ isAsyncEncryptionAvailable: async () => false })],
    [
      "refuses the first key",
      fakeVault({
        encryptStringAsync: async () => {
          throw new Error("denied");
        },
      }),
    ],
  ] as const)("blocks when the keychain %s, and writes nothing", async (_, vault) => {
    const { gate, directory } = setup(vault, "darwin");
    expect(await gate.status()).toBe("blocked");
    expect((await gate.key()).ok).toBe(false);
    expect(filesIn(directory)).toEqual([]);
  });
});

// Guards: the key reaching the logs.
it("never logs the key", async () => {
  const { gate, records } = setup();
  const key = (await keyOf(gate)).toString("hex");
  expect(JSON.stringify(records)).not.toContain(key);
});

// Guards: a storage failure that leaves no cause in the log, or writes a path there.
describe("storage gate: logged causes", () => {
  it("names why the protection could not be read", async () => {
    const vault = fakeVault({
      isAsyncEncryptionAvailable: async () => {
        throw Object.assign(new Error("/Users/x"), { code: "EACCES" });
      },
    });
    const { gate, records } = setup(vault);
    expect(await gate.status()).toBe("blocked");
    expect(records.map((record) => record.message)).toEqual([
      "storage protection could not be read (EACCES)",
    ]);
  });
});

// Guards: a demo run creating or reading a keychain item it has no use for.
it("never touches the vault when keyless", async () => {
  const vault = fakeVault();
  const calls = vi.spyOn(vault, "isAsyncEncryptionAvailable");
  const directory = mkdtempSync(join(tmpdir(), "pochimail-gate-"));
  const gate = createStorageGate({
    vault,
    platform: "darwin",
    directory,
    databaseFile: join(directory, "pochimail.db"),
    keyless: true,
    logger: createLogger({ sink: { write: () => undefined } }),
  });
  expect(await gate.status()).toBe("ready");
  expect(await gate.key()).toEqual({ ok: true, value: undefined });
  expect(calls).not.toHaveBeenCalled();
  expect(filesIn(directory)).toEqual([]);
});
