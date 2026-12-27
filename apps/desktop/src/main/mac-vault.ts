import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import { createKeyTool, type KeyTool } from "./mac-key-tool.ts";
import { SECRETS_FILE } from "./secret-vault.ts";
import { readIfReadable, setAsideForeignData } from "./set-aside.ts";
import { STORAGE_FILES } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

const MAGIC = Buffer.from("PMK1");
const IV_BYTES = 12;
const TAG_BYTES = 16;

const isOwn = (blob: Buffer): boolean => blob.subarray(0, MAGIC.length).equals(MAGIC);

/** Whether anything in this profile may still need the data key. An unreadable file may. */
const holdsOwnData = (userData: string): boolean => {
  const keyFile = join(userData, STORAGE_FILES.keychainKey);
  const key = readIfReadable(keyFile);
  if (key === undefined ? existsSync(keyFile) : isOwn(key)) return true;
  const secretsFile = join(userData, SECRETS_FILE);
  if (!existsSync(secretsFile)) return false;
  try {
    const stored = readIfReadable(secretsFile)?.toString("utf8") ?? "";
    const { entries } = JSON.parse(stored) as { entries: Record<string, string> };
    return Object.values(entries).some((wrapped) => isOwn(Buffer.from(wrapped, "base64")));
  } catch {
    return true;
  }
};

const seal = (key: Buffer, plain: string): Buffer => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), data]);
};

const open = (key: Buffer, blob: Buffer): string => {
  if (!isOwn(blob)) throw new Error("not sealed by this vault");
  const tagAt = MAGIC.length + IV_BYTES;
  const iv = blob.subarray(MAGIC.length, tagAt);
  const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(blob.subarray(tagAt, tagAt + TAG_BYTES));
  return Buffer.concat([
    decipher.update(blob.subarray(tagAt + TAG_BYTES)),
    decipher.final(),
  ]).toString("utf8");
};

export type MacVault = KeyVault & Required<Pick<KeyVault, "eraseKey" | "setAsideOldData">>;

/** Wraps with a key held by `security`. It never reads what `safeStorage` wrapped. */
export const createMacVault = (options: { tool: KeyTool; userData: string }): MacVault => {
  const { tool, userData } = options;
  let held: Promise<Buffer> | undefined;
  const load = async (): Promise<Buffer> => {
    const found = await tool.find();
    if (found !== undefined) return found;
    // A new key would strand what the lost one wrapped.
    if (holdsOwnData(userData)) throw new Error("the data key is missing from the keychain");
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
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (plain) => {
      const key = await dataKey();
      const sealed = seal(key, plain);
      if (open(key, sealed) !== plain) throw new Error("the sealed value does not read back");
      return sealed;
    },
    decryptStringAsync: async (blob) => ({
      result: open(await dataKey(), blob),
      shouldReEncrypt: false,
    }),
    eraseKey: async () => {
      held = undefined;
      await tool.remove();
    },
    setAsideOldData: (logger: Pick<Logger, "error">) => {
      try {
        setAsideForeignData(userData, STORAGE_FILES.keychainKey, (key) => !isOwn(key));
      } catch (cause) {
        // The old key file stays, so the storage gate blocks and nothing is written over it.
        logger.error(`old data could not be set aside (${causeName(cause)})`, {
          operation: "start",
          code: "storage.failed",
        });
      }
    },
  };
};

/**
 * The vault each OS uses. macOS never gets `safeStorage`, and Chromium gets a mock keychain:
 * either one would read a keychain item of this app, and an ad-hoc signed update prompts for it.
 */
export const platformVault = (options: {
  platform: NodeJS.Platform;
  userData: string;
  appName: string;
  safeStorage: KeyVault;
  appendSwitch: (name: string) => void;
}): KeyVault => {
  if (options.platform !== "darwin") return options.safeStorage;
  options.appendSwitch("use-mock-keychain");
  return createMacVault({
    tool: createKeyTool(`${options.appName} Data Key`),
    userData: options.userData,
  });
};
