import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createKeyTool, type KeyTool } from "./mac-key-tool.ts";
import { SECRETS_FILE } from "./secret-vault.ts";
import { STORAGE_FILES } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

const MAGIC = Buffer.from("PMK1");
const IV_BYTES = 12;
const TAG_BYTES = 16;

const isOwn = (blob: Buffer): boolean => blob.subarray(0, MAGIC.length).equals(MAGIC);

/** Every blob the vault has wrapped in this profile. An unreadable file counts for nothing. */
const wrappedBlobs = (userData: string): Buffer[] => {
  const keyFile = join(userData, STORAGE_FILES.keychainKey);
  const secretsFile = join(userData, SECRETS_FILE);
  const blobs = existsSync(keyFile) ? [readFileSync(keyFile)] : [];
  if (!existsSync(secretsFile)) return blobs;
  try {
    const { entries } = JSON.parse(readFileSync(secretsFile, "utf8")) as { entries: object };
    for (const wrapped of Object.values(entries))
      if (typeof wrapped === "string") blobs.push(Buffer.from(wrapped, "base64"));
  } catch {
    return blobs;
  }
  return blobs;
};

const seal = (key: Buffer, plain: string): Buffer => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), data]);
};

const open = (key: Buffer, blob: Buffer): string => {
  const tagAt = MAGIC.length + IV_BYTES;
  const decipher = createDecipheriv("aes-256-gcm", key, blob.subarray(MAGIC.length, tagAt));
  decipher.setAuthTag(blob.subarray(tagAt, tagAt + TAG_BYTES));
  return Buffer.concat([
    decipher.update(blob.subarray(tagAt + TAG_BYTES)),
    decipher.final(),
  ]).toString("utf8");
};

/**
 * Wraps with a key held by `security`. A blob from `safeStorage` is still read through it, and
 * reported as due for re-encryption so the caller moves it over.
 */
export const createMacVault = (options: {
  tool: KeyTool;
  legacy: KeyVault;
  hasOwnBlobs: () => boolean;
}): KeyVault & { eraseKey: () => Promise<void> } => {
  const { tool, legacy, hasOwnBlobs } = options;
  let held: Promise<Buffer> | undefined;
  const load = async (): Promise<Buffer> => {
    const found = await tool.find();
    if (found !== undefined) return found;
    // A new key would strand what the lost one wrapped.
    if (hasOwnBlobs()) throw new Error("the data key is missing from the keychain");
    await tool.add(randomBytes(32));
    const stored = await tool.find();
    if (stored === undefined) throw new Error("the new data key was not kept");
    return stored;
  };
  const dataKey = (): Promise<Buffer> => {
    held ??= load().catch((cause: unknown) => {
      held = undefined;
      throw cause;
    });
    return held;
  };

  return {
    // Asking `safeStorage` would read its keychain item, and prompt.
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (plain) => {
      const key = await dataKey();
      const sealed = seal(key, plain);
      if (open(key, sealed) !== plain) throw new Error("the sealed value does not read back");
      return sealed;
    },
    decryptStringAsync: async (blob) => {
      if (isOwn(blob)) return { result: open(await dataKey(), blob), shouldReEncrypt: false };
      const { result } = await legacy.decryptStringAsync(blob);
      return { result, shouldReEncrypt: true };
    },
    eraseKey: async () => {
      held = undefined;
      await tool.remove();
    },
  };
};

/**
 * The vault each OS uses. On macOS, a profile with nothing left to move also switches Chromium to
 * a mock keychain, or its cookie encryption would read the `safeStorage` item and prompt.
 */
export const platformVault = (options: {
  platform: NodeJS.Platform;
  userData: string;
  appName: string;
  safeStorage: KeyVault;
  appendSwitch: (name: string) => void;
}): KeyVault => {
  const { platform, userData, safeStorage } = options;
  if (platform !== "darwin") return safeStorage;
  if (wrappedBlobs(userData).every(isOwn)) options.appendSwitch("use-mock-keychain");
  return createMacVault({
    tool: createKeyTool(`${options.appName} Data Key`),
    legacy: safeStorage,
    hasOwnBlobs: () => wrappedBlobs(userData).some(isOwn),
  });
};
