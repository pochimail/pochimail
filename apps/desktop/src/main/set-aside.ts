import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { basename, join } from "node:path";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import { RECONNECT_FILE } from "#shared/reconnect-marker.ts";
import { writeFileAtomic } from "./atomic-write.ts";
import { databasePathFor } from "./database-path.ts";
import { SECRETS_FILE } from "./secret-vault.ts";
import { readStorageChoice } from "./storage-choice.ts";
import { STORAGE_FILES } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

export const SET_ASIDE_DIR = "set-aside";

/** `undefined` when the file is absent or cannot be read: the storage gate reports the latter. */
export const readIfReadable = (file: string): Buffer | undefined => {
  try {
    return readFileSync(file);
  } catch {
    return undefined;
  }
};

type SetAside = { readonly askToReconnect: boolean };

/**
 * Moves data this vault cannot read into `set-aside/<n>`, unread and never over an earlier copy.
 * `marker`, the file that shows the data is foreign, moves last: while it is in place, an
 * interrupted move resumes at the next start.
 */
export const setAsideForeignData = (
  userData: string,
  marker: string,
  isForeign: (content: Buffer) => boolean,
  { askToReconnect }: SetAside = { askToReconnect: true },
): void => {
  const root = join(userData, SET_ASIDE_DIR);
  const partial = join(root, "partial");
  const markerFile = join(userData, marker);
  const content = readIfReadable(markerFile);
  if (content !== undefined && isForeign(content)) {
    mkdirSync(partial, { recursive: true, mode: 0o700 });
    const database = databasePathFor(userData);
    const files = [
      database,
      `${database}-wal`,
      `${database}-shm`,
      `${database}-journal`,
      join(userData, SECRETS_FILE),
      markerFile,
    ];
    for (const file of files) {
      if (!existsSync(file)) continue;
      const kept = join(partial, basename(file));
      if (existsSync(kept)) throw new Error("a set-aside copy would be overwritten");
      renameSync(file, kept);
    }
  }
  if (!existsSync(partial)) return;
  if (askToReconnect) writeFileAtomic(join(userData, RECONNECT_FILE), "");
  let number = 1;
  while (existsSync(join(root, String(number)))) number += 1;
  renameSync(partial, join(root, String(number)));
};

/** Sets aside what an earlier release locked with a passphrase: no screen asks for it any more. */
export const setAsidePassphraseData = (userData: string, logger: Pick<Logger, "error">): void => {
  const choice = readStorageChoice(join(userData, STORAGE_FILES.choice));
  try {
    setAsideForeignData(
      userData,
      STORAGE_FILES.choice,
      () => choice.ok && choice.value?.mode === "passphrase",
    );
  } catch (cause) {
    // The choice file stays, so the storage gate blocks and nothing is written over the data.
    logger.error(`old data could not be set aside (${causeName(cause)})`, {
      operation: "start",
      code: "storage.failed",
    });
  }
};

const isUnreadable = async (vault: KeyVault, wrapped: Buffer): Promise<boolean> => {
  if (!(await vault.isAsyncEncryptionAvailable())) return false;
  try {
    await vault.decryptStringAsync(wrapped);
    return false;
  } catch {
    return true;
  }
};

/**
 * Windows saves the key behind `safeStorage` seconds after the first use. A first launch killed
 * before that leaves a database key nothing can read. With no sign-in ever stored there is nothing
 * to reconnect, so both are moved aside and made again.
 */
export const setAsideUnsavedKeyData = async (
  userData: string,
  vault: KeyVault,
  platform: NodeJS.Platform,
  logger: Pick<Logger, "error">,
): Promise<void> => {
  if (platform !== "win32" || existsSync(join(userData, SECRETS_FILE))) return;
  const wrapped = readIfReadable(join(userData, STORAGE_FILES.keychainKey));
  if (wrapped === undefined) return;
  try {
    if (!(await isUnreadable(vault, wrapped))) return;
    setAsideForeignData(userData, STORAGE_FILES.keychainKey, () => true, { askToReconnect: false });
    logger.error("database key was never saved, data set aside", {
      operation: "start",
      code: "storage.failed",
    });
  } catch (cause) {
    logger.error(`unreadable data could not be set aside (${causeName(cause)})`, {
      operation: "start",
      code: "storage.failed",
    });
  }
};
