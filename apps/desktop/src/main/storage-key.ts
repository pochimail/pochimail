import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { writeFileAtomic } from "./atomic-write.ts";

export type KeyVault = {
  isAsyncEncryptionAvailable: () => Promise<boolean>;
  encryptStringAsync: (plain: string) => Promise<Buffer>;
  decryptStringAsync: (cipher: Buffer) => Promise<{ result: string; shouldReEncrypt: boolean }>;
  getSelectedStorageBackend?: () => string;
  /** Removes the key this vault owns, where it owns one. */
  eraseKey?: () => Promise<void>;
  /** Moves aside data another kind of vault wrapped, before anything opens it. */
  setAsideOldData?: (logger: Pick<Logger, "error">) => void;
};

export type KeyProtection =
  | { level: "os-keychain"; backend: string }
  | { level: "basic-text" }
  | { level: "unavailable" };

export const keyProtection = async (
  vault: KeyVault,
  platform: NodeJS.Platform,
): Promise<KeyProtection> => {
  if (!(await vault.isAsyncEncryptionAvailable())) return { level: "unavailable" };
  if (platform !== "linux")
    return { level: "os-keychain", backend: platform === "darwin" ? "keychain" : "dpapi" };
  const backend = vault.getSelectedStorageBackend?.() ?? "unknown";
  return backend === "basic_text" || backend === "unknown"
    ? { level: "basic-text" }
    : { level: "os-keychain", backend };
};

export class DatabaseKeyError extends Error {
  readonly reason:
    | "keychain-unavailable"
    | "key-file-invalid"
    | "key-missing-database-exists"
    | "choice-file-invalid";
  constructor(reason: DatabaseKeyError["reason"]) {
    super(`Database key: ${reason}`);
    this.name = "DatabaseKeyError";
    this.reason = reason;
  }
}

export const loadOrCreateDatabaseKey = async (
  vault: KeyVault,
  keyFile: string,
  platform: NodeJS.Platform,
  databaseFile: string,
): Promise<Result<Buffer | undefined, DatabaseKeyError>> => {
  const { level } = await keyProtection(vault, platform);
  if (level === "unavailable") return err(new DatabaseKeyError("keychain-unavailable"));
  if (level === "basic-text") return ok(undefined);
  if (existsSync(keyFile)) {
    try {
      const { result, shouldReEncrypt } = await vault.decryptStringAsync(readFileSync(keyFile));
      if (!/^[0-9a-f]{64}$/i.test(result)) return err(new DatabaseKeyError("key-file-invalid"));
      if (shouldReEncrypt) writeFileAtomic(keyFile, await vault.encryptStringAsync(result));
      return ok(Buffer.from(result, "hex"));
    } catch {
      return err(new DatabaseKeyError("key-file-invalid"));
    }
  }
  if (existsSync(databaseFile)) return err(new DatabaseKeyError("key-missing-database-exists"));
  const key = randomBytes(32);
  writeFileAtomic(keyFile, await vault.encryptStringAsync(key.toString("hex")));
  return ok(key);
};
