import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { basename, join } from "node:path";
import { RECONNECT_FILE } from "#shared/reconnect-marker.ts";
import { writeFileAtomic } from "./atomic-write.ts";
import { databasePathFor } from "./database-path.ts";
import { SECRETS_FILE } from "./secret-vault.ts";
import { STORAGE_FILES } from "./storage-gate.ts";

export const SET_ASIDE_DIR = "set-aside";

/** `undefined` when the file is absent or cannot be read: the storage gate reports the latter. */
export const readIfReadable = (file: string): Buffer | undefined => {
  try {
    return readFileSync(file);
  } catch {
    return undefined;
  }
};

/**
 * Moves data this vault cannot read into `set-aside/<n>`, unread and never over an earlier copy.
 * The key file moves last: while it is in place, an interrupted move resumes at the next start.
 */
export const setAsideForeignData = (
  userData: string,
  isForeign: (key: Buffer) => boolean,
): void => {
  const root = join(userData, SET_ASIDE_DIR);
  const partial = join(root, "partial");
  const keyFile = join(userData, STORAGE_FILES.keychainKey);
  const key = readIfReadable(keyFile);
  if (key !== undefined && isForeign(key)) {
    mkdirSync(partial, { recursive: true, mode: 0o700 });
    const database = databasePathFor(userData);
    const files = [
      database,
      `${database}-wal`,
      `${database}-shm`,
      `${database}-journal`,
      join(userData, SECRETS_FILE),
      keyFile,
    ];
    for (const file of files) {
      if (!existsSync(file)) continue;
      const kept = join(partial, basename(file));
      if (existsSync(kept)) throw new Error("a set-aside copy would be overwritten");
      renameSync(file, kept);
    }
  }
  if (!existsSync(partial)) return;
  writeFileAtomic(join(userData, RECONNECT_FILE), "");
  let number = 1;
  while (existsSync(join(root, String(number)))) number += 1;
  renameSync(partial, join(root, String(number)));
};
