import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import { RECONNECT_FILE } from "#shared/reconnect-marker.ts";
import type { StorageStatus } from "#shared/storage-calls.ts";
import { writeFileAtomic } from "./atomic-write.ts";
import { SECRETS_FILE } from "./secret-vault.ts";
import {
  createUnprotectedKey,
  readStorageChoice,
  readUnprotectedKey,
  writeStorageChoice,
} from "./storage-choice.ts";
import {
  DatabaseKeyError,
  type KeyVault,
  keyProtection,
  loadOrCreateDatabaseKey,
} from "./storage-key.ts";

export const STORAGE_FILES = {
  choice: "storage-protection.json",
  keychainKey: "db.key",
  plainKey: "db.key.plain",
} as const;

type DatabaseKey = Result<Buffer | undefined, DatabaseKeyError>;

type StorageGateOptions = {
  vault: KeyVault;
  platform: NodeJS.Platform;
  directory: string;
  databaseFile: string;
  keyless?: boolean;
  logger: Logger;
};

export const createStorageGate = (options: StorageGateOptions) => {
  const { vault, platform, directory, databaseFile, logger } = options;
  const choiceFile = join(directory, STORAGE_FILES.choice);
  const keychainKeyFile = join(directory, STORAGE_FILES.keychainKey);
  const plainKeyFile = join(directory, STORAGE_FILES.plainKey);
  const hasNoPasswordManager = async () =>
    platform === "linux" && (await keyProtection(vault, platform)).level === "basic-text";

  /** An earlier install may have left sign-ins on disk. The marker goes first, to survive a crash. */
  const dropStoredSignIns = (): void => {
    const secrets = join(directory, SECRETS_FILE);
    if (!existsSync(secrets)) return;
    writeFileAtomic(join(directory, RECONNECT_FILE), "");
    rmSync(secrets);
  };

  const decide = async (): Promise<DatabaseKey> => {
    const choice = readStorageChoice(choiceFile);
    if (!choice.ok) return choice;
    // Still here only if setting the old data aside failed: nothing may be written over it.
    if (choice.value?.mode === "passphrase")
      return err(new DatabaseKeyError("key-missing-database-exists"));
    if (choice.value?.mode === "unprotected") {
      if (await hasNoPasswordManager()) dropStoredSignIns();
      return readUnprotectedKey(plainKeyFile);
    }
    if (options.keyless) return ok(undefined);
    if (!(await hasNoPasswordManager()))
      return loadOrCreateDatabaseKey(vault, keychainKeyFile, platform, databaseFile);
    if (existsSync(databaseFile)) return err(new DatabaseKeyError("key-missing-database-exists"));
    const key = createUnprotectedKey(plainKeyFile);
    writeStorageChoice(choiceFile, { mode: "unprotected" });
    return ok(key);
  };

  let settled: DatabaseKey | undefined;
  const decided = decide()
    .catch((cause: unknown): DatabaseKey => {
      logger.error(`storage protection could not be read (${causeName(cause)})`, {
        operation: "start",
        code: "storage.failed",
      });
      return err(new DatabaseKeyError("key-file-invalid"));
    })
    .then((key) => {
      settled = key;
      return key;
    });

  return {
    status: async (): Promise<StorageStatus> => ((await decided).ok ? "ready" : "blocked"),

    key: async (): Promise<DatabaseKey> => {
      const key = await decided;
      return key.ok && key.value !== undefined ? ok(Buffer.from(key.value)) : key;
    },

    dispose: (): void => {
      if (settled?.ok) settled.value?.fill(0);
    },
  };
};

export type StorageGate = ReturnType<typeof createStorageGate>;
