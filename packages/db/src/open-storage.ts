import { AsyncLocalStorage } from "node:async_hooks";
import { closeSync, openSync, readSync } from "node:fs";
import { StorageError } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import Database from "better-sqlite3-multiple-ciphers";
import { createSenderHasher } from "./mailbox/hmac-sender-hasher.ts";
import { migrate } from "./migrator.ts";
import { guardSchema } from "./schema-guard.ts";
import type { Storage } from "./shared/storage.ts";

const CACHE_KIB = 32 * 1024;
const MMAP_BYTES = 256 * 1024 * 1024;

/** The file is there and is not a database this key can read. */
export class DamagedDatabase extends StorageError {}

const UNREADABLE = /^SQLITE_(NOTADB|CORRUPT)/;

function connect(path: string, key: Uint8Array, readonly: boolean): Database.Database {
  const db = new Database(path, { readonly });
  const hasher = createSenderHasher(key);
  try {
    db.pragma("cipher='sqlcipher'");
    db.pragma(`key="x'${Buffer.from(key).toString("hex")}'"`);
    db.prepare("SELECT count(*) FROM sqlite_master").get();
    db.pragma("foreign_keys = ON");
    db.pragma("secure_delete = ON");
    db.pragma("temp_store = MEMORY");
    db.pragma(`cache_size = -${CACHE_KIB}`);
    db.pragma(`mmap_size = ${MMAP_BYTES}`);
    db.pragma("busy_timeout = 5000");
    db.function("sender_hash", { deterministic: true }, (account, address) =>
      hasher.hash(String(account), String(address)),
    );
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function openStorage(path: string, key: Uint8Array): Result<Storage, StorageError> {
  if (key.length !== 32) return err(new StorageError("The database key must be 32 bytes"));
  let writer: Database.Database | undefined;
  let reader: Database.Database | undefined;
  try {
    writer = connect(path, key, false);
    writer.pragma("journal_mode = wal");
    writer.pragma("synchronous = normal");
    const migrated = migrate(writer);
    if (!migrated.ok) {
      writer.close();
      return migrated;
    }
    const guarded = guardSchema(writer);
    if (!guarded.ok) {
      writer.close();
      return guarded;
    }
    reader = connect(path, key, true);
  } catch (cause) {
    writer?.close();
    reader?.close();
    const message = "Could not open the database (wrong key or damaged file)";
    const unreadable = cause instanceof Database.SqliteError && UNREADABLE.test(cause.code);
    return err(new (unreadable ? DamagedDatabase : StorageError)(message, { cause }));
  }
  const [w, r] = [writer, reader];
  let tail: Promise<unknown> = Promise.resolve();
  const inside = new AsyncLocalStorage<true>();
  return ok({
    writer: w,
    reader: r,
    senderHasher: createSenderHasher(key),
    exclusive<T>(fn: () => Promise<T> | T): Promise<T> {
      const run = () => inside.run(true, fn);
      const next = tail.then(run, run);
      tail = next.catch(() => undefined);
      return next;
    },
    inExclusive: () => inside.getStore() === true,
    close() {
      r.close();
      w.close();
    },
  });
}

export function isPlainSqliteFile(path: string): boolean {
  const fd = openSync(path, "r");
  try {
    const header = Buffer.alloc(16);
    readSync(fd, header, 0, 16, 0);
    return header.toString("latin1").startsWith("SQLite format 3");
  } finally {
    closeSync(fd);
  }
}
