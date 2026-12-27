import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLogger } from "@pochimail/logger/logger";
import { describe, expect, it, vi } from "vitest";
import { fakeVault } from "#test-support/fake-key-vault.ts";
import type { KeyTool } from "./mac-key-tool.ts";
import { createMacVault, platformVault } from "./mac-vault.ts";
import { createStorageGate } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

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
const emptyProfile = () => mkdtempSync(join(tmpdir(), "pochimail-mac-"));
const logger = createLogger({ sink: { write: () => undefined } });
const gateFor = (directory: string, vault: KeyVault) =>
  createStorageGate({
    vault,
    platform: "darwin",
    directory,
    databaseFile: join(directory, "pochimail.db"),
    logger,
  });

/** `safeStorage` that fails the test if anything at all is asked of it. */
const untouchable = new Proxy({} as KeyVault, {
  get: (_target, name) => {
    throw new Error(`safeStorage.${String(name)} was used on macOS`);
  },
});

const onPlatform = (platform: NodeJS.Platform, safeStorage: KeyVault) => {
  const appendSwitch = vi.fn();
  const userData = emptyProfile();
  const vault = platformVault({ platform, userData, appName: "Test", safeStorage, appendSwitch });
  return { vault, switches: appendSwitch.mock.calls };
};

describe("the vault of each OS", () => {
  // Guards: a macOS call to safeStorage, or Chromium left on the real keychain: either one prompts.
  it("never touches safeStorage on macOS, and mocks Chromium's keychain", () => {
    expect(onPlatform("darwin", untouchable).switches).toEqual([["use-mock-keychain"]]);
  });

  // Guards: Windows or Linux moved off safeStorage.
  it("leaves other systems on safeStorage", () => {
    for (const platform of ["win32", "linux"] as const) {
      const safeStorage = fakeVault();
      const { vault, switches } = onPlatform(platform, safeStorage);
      expect(vault).toBe(safeStorage);
      expect(switches).toEqual([]);
    }
  });
});

describe("data left by safeStorage", () => {
  // Guards: old data read, overwritten or deleted instead of set aside for a fresh start.
  it("is set aside, then a new key is made", async () => {
    const directory = emptyProfile();
    writeFileSync(join(directory, "db.key"), "v10 old wrapped key");
    const vault = createMacVault({ tool: memoryTool(), userData: directory });
    vault.setAsideOldData(logger);
    expect(await gateFor(directory, vault).status()).toBe("ready");
    expect(readFileSync(join(directory, "set-aside", "1", "db.key"), "utf8")).toBe(
      "v10 old wrapped key",
    );
  });

  // Guards: a move that failed, followed by a new key written over the old one.
  it("blocks and keeps the old key when it could not be moved", async () => {
    const directory = emptyProfile();
    writeFileSync(join(directory, "db.key"), "v10 old wrapped key");
    const vault = createMacVault({ tool: memoryTool(), userData: directory });
    expect(await gateFor(directory, vault).status()).toBe("blocked");
    expect(readFileSync(join(directory, "db.key"), "utf8")).toBe("v10 old wrapped key");
  });

  // Guards: an unreadable key file crashing startup instead of showing the blocked screen.
  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "blocks on a key file that cannot be read",
    async () => {
      const directory = emptyProfile();
      writeFileSync(join(directory, "db.key"), "x");
      chmodSync(join(directory, "db.key"), 0o000);
      const tool = memoryTool();
      const vault = createMacVault({ tool, userData: directory });
      expect(() => vault.setAsideOldData(logger)).not.toThrow();
      expect(await gateFor(directory, vault).status()).toBe("blocked");
      await expect(vault.encryptStringAsync("x")).rejects.toThrow("missing");
      expect(tool.held()).toBeUndefined();
    },
  );
});

describe("the data key", () => {
  // Guards: a new key created over data the lost one wrapped.
  it("is not replaced while something it wrapped remains", async () => {
    const directory = emptyProfile();
    writeFileSync(join(directory, "db.key"), "PMK1 sealed");
    const tool = memoryTool();
    const vault = createMacVault({ tool, userData: directory });
    await expect(vault.encryptStringAsync("x")).rejects.toThrow("missing");
    expect(tool.held()).toBeUndefined();
  });

  // Guards: plaintext in a sealed value, a shortened tag accepted, or a key cached after erase.
  it("seals with a stored key and forgets it on erase", async () => {
    const vault = createMacVault({ tool: memoryTool(), userData: emptyProfile() });
    const sealed = await vault.encryptStringAsync("plain-value");
    expect(sealed.toString("latin1")).not.toContain("plain-value");
    expect(await vault.decryptStringAsync(sealed)).toEqual({
      result: "plain-value",
      shouldReEncrypt: false,
    });
    await expect(vault.decryptStringAsync(sealed.subarray(0, 20))).rejects.toThrow();
    await vault.eraseKey();
    await expect(vault.decryptStringAsync(sealed)).rejects.toThrow();
  });
});
