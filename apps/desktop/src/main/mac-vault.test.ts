import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLogger } from "@pochimail/logger/logger";
import { describe, expect, it, vi } from "vitest";
import { fakeVault } from "#test-support/fake-key-vault.ts";
import type { KeyTool } from "./mac-key-tool.ts";
import { createMacVault, platformVault } from "./mac-vault.ts";
import { createSecretVault } from "./secret-vault.ts";
import { createStorageGate } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

const DB_KEY = "ab".repeat(32);

const memoryTool = (): KeyTool & { held: () => Buffer | undefined } => {
  let held: Buffer | undefined;
  return {
    held: () => held,
    find: async () => held,
    add: async (key) => {
      held ??= Buffer.from(key);
    },
    remove: async () => {
      held = undefined;
    },
  };
};

/** A profile as `safeStorage` left it. */
const oldProfile = async () => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-mac-"));
  const wrap = async (value: string) => fakeVault().encryptStringAsync(value);
  writeFileSync(join(directory, "db.key"), await wrap(DB_KEY));
  const entries = {
    first: (await wrap("token-one")).toString("base64"),
    second: (await wrap("token-two")).toString("base64"),
  };
  writeFileSync(join(directory, "secrets.json"), JSON.stringify({ version: 1, entries }));
  const bytes = () =>
    ["db.key", "secrets.json"].map((name) => readFileSync(join(directory, name), "base64"));
  return { directory, bytes };
};

const start = (directory: string, tool: KeyTool, legacy: KeyVault) => {
  const logger = createLogger({ sink: { write: () => undefined } });
  const vault = createMacVault({ tool, legacy, hasOwnBlobs: () => false });
  const file = join(directory, "secrets.json");
  const secrets = createSecretVault({ vault, file, platform: "darwin", logger });
  const gate = createStorageGate({
    vault,
    platform: "darwin",
    directory,
    databaseFile: join(directory, "pochimail.db"),
    afterKeychainKey: () => secrets.readAll(),
    logger,
  });
  return { gate, secrets };
};

const switchesFor = (directory: string, platform: NodeJS.Platform = "darwin") => {
  const appendSwitch = vi.fn();
  const safeStorage = fakeVault();
  const userData = directory;
  const vault = platformVault({ platform, userData, appName: "Test", safeStorage, appendSwitch });
  return { calls: appendSwitch.mock.calls, kept: vault === safeStorage };
};

describe("moving off safeStorage", () => {
  // Guards: an entry left behind, which would prompt again at a later launch or be lost.
  it("moves every entry in one launch, then never asks the old vault", async () => {
    const { directory } = await oldProfile();
    const tool = memoryTool();
    expect(switchesFor(directory).calls).toEqual([]);
    expect(await start(directory, tool, fakeVault()).gate.status()).toBe("ready");
    expect(switchesFor(directory).calls).toEqual([["use-mock-keychain"]]);

    const gone = fakeVault({ decryptStringAsync: vi.fn(async () => Promise.reject(new Error())) });
    const { gate, secrets } = start(directory, tool, gone);
    const key = await gate.key();
    expect(key.ok && key.value?.toString("hex")).toBe(DB_KEY);
    expect(await secrets.get("second")).toEqual({ ok: true, value: "token-two" });
    expect(gone.decryptStringAsync).not.toHaveBeenCalled();
  });

  // Guards: a refused prompt, or a locked keychain, overwriting what only the old key can read.
  it("changes nothing when either keychain refuses", async () => {
    const refuse = async () => Promise.reject(new Error("refused"));
    for (const [tool, legacy] of [
      [memoryTool(), fakeVault({ decryptStringAsync: refuse })],
      [{ ...memoryTool(), find: refuse }, fakeVault()],
    ] as const) {
      const { directory, bytes } = await oldProfile();
      const before = bytes();
      expect(await start(directory, tool, legacy).gate.status()).toBe("blocked");
      expect(bytes()).toEqual(before);
    }
  });

  // Guards: a launch interrupted between two entries leaving either of them unreadable.
  it("finishes a move that stopped halfway", async () => {
    const { directory } = await oldProfile();
    const tool = memoryTool();
    let asked = 0;
    const once = fakeVault({
      decryptStringAsync: async (cipher) => {
        asked += 1;
        if (asked > 1) throw new Error("stopped");
        return fakeVault().decryptStringAsync(cipher);
      },
    });
    await start(directory, tool, once).gate.status();
    expect(switchesFor(directory).calls).toEqual([]);
    const { gate, secrets } = start(directory, tool, fakeVault());
    expect(await gate.status()).toBe("ready");
    expect(await secrets.get("first")).toEqual({ ok: true, value: "token-one" });
    expect(await secrets.get("second")).toEqual({ ok: true, value: "token-two" });
  });
});

describe("the data key", () => {
  // Guards: a new key created over data the lost one wrapped.
  it("is not replaced while something it wrapped remains", async () => {
    const tool = memoryTool();
    const vault = createMacVault({ tool, legacy: fakeVault(), hasOwnBlobs: () => true });
    await expect(vault.encryptStringAsync("x")).rejects.toThrow("missing");
    expect(tool.held()).toBeUndefined();
  });

  // Guards: plaintext in a sealed value, or a key still cached after erase.
  it("seals with a stored key and forgets it on erase", async () => {
    const tool = memoryTool();
    const vault = createMacVault({ tool, legacy: fakeVault(), hasOwnBlobs: () => false });
    const sealed = await vault.encryptStringAsync("plain-value");
    expect(sealed.toString("latin1")).not.toContain("plain-value");
    expect(await vault.decryptStringAsync(sealed)).toEqual({
      result: "plain-value",
      shouldReEncrypt: false,
    });
    await vault.eraseKey();
    await expect(vault.decryptStringAsync(sealed)).rejects.toThrow();
  });

  // Guards: Windows or Linux moved off safeStorage.
  it("leaves other systems on safeStorage", () => {
    const directory = mkdtempSync(join(tmpdir(), "pochimail-mac-"));
    for (const platform of ["win32", "linux"] as const)
      expect(switchesFor(directory, platform)).toEqual({ calls: [], kept: true });
  });
});
