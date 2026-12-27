import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import {
  passphraseSchema,
  type StorageOutcome,
  type StorageStatus,
  unlockPassphraseSchema,
} from "#shared/storage-calls.ts";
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
import {
  createPassphraseChoice,
  keyForPassphrase,
  type PassphraseChoice,
} from "./storage-passphrase.ts";

export const STORAGE_FILES = {
  choice: "storage-protection.json",
  keychainKey: "db.key",
  plainKey: "db.key.plain",
} as const;

type DatabaseKey = Result<Buffer | undefined, DatabaseKeyError>;
type State =
  | { kind: "choose" }
  | { kind: "locked"; choice: PassphraseChoice }
  | { kind: "settled"; key: DatabaseKey; passphrase?: true };

type StorageGateOptions = {
  vault: KeyVault;
  platform: NodeJS.Platform;
  directory: string;
  databaseFile: string;
  keyless?: boolean;
  /** Runs once the keychain has given up the database key, before anything is ready. */
  afterKeychainKey?: () => Promise<void>;
  logger: Logger;
};

export const createStorageGate = (options: StorageGateOptions) => {
  const { vault, platform, databaseFile, logger } = options;
  const choiceFile = join(options.directory, STORAGE_FILES.choice);
  const keychainKeyFile = join(options.directory, STORAGE_FILES.keychainKey);
  const plainKeyFile = join(options.directory, STORAGE_FILES.plainKey);

  const decide = async (): Promise<State> => {
    const choice = readStorageChoice(choiceFile);
    if (!choice.ok) return { kind: "settled", key: choice };
    if (choice.value?.mode === "unprotected")
      return { kind: "settled", key: readUnprotectedKey(plainKeyFile) };
    if (choice.value?.mode === "passphrase") return { kind: "locked", choice: choice.value };
    if (options.keyless) return { kind: "settled", key: ok(undefined) };
    if ((await keyProtection(vault, platform)).level === "basic-text")
      return existsSync(databaseFile)
        ? { kind: "settled", key: err(new DatabaseKeyError("key-missing-database-exists")) }
        : { kind: "choose" };
    const key = await loadOrCreateDatabaseKey(vault, keychainKeyFile, platform, databaseFile);
    if (key.ok) await options.afterKeychainKey?.();
    return { kind: "settled", key };
  };

  let state: State | undefined;
  let busy = false;
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  const started = decide()
    .catch((cause: unknown): State => {
      logger.error(`storage protection could not be read (${causeName(cause)})`, {
        operation: "start",
        code: "storage.failed",
      });
      return { kind: "settled", key: err(new DatabaseKeyError("key-file-invalid")) };
    })
    .then((next) => {
      state = next;
      if (next.kind === "settled") release();
    });
  const settle = (key: Buffer, passphrase?: true): void => {
    state = { kind: "settled", key: ok(key), ...(passphrase ? { passphrase } : {}) };
    release();
  };

  const answer = async (
    question: State["kind"],
    run: (current: State) => Promise<StorageOutcome>,
  ): Promise<StorageOutcome> => {
    await started;
    if (state?.kind !== question || busy) return "failed";
    busy = true;
    try {
      return await run(state);
    } catch (cause) {
      logger.error(`storage protection could not be saved (${causeName(cause)})`, {
        operation: "start",
        code: "storage.failed",
      });
      return "failed";
    } finally {
      busy = false;
    }
  };

  return {
    status: async (): Promise<StorageStatus> => {
      await started;
      if (state?.kind === "choose" || state?.kind === "locked") return state.kind;
      return state?.kind === "settled" && !state.key.ok ? "blocked" : "ready";
    },

    key: async (): Promise<DatabaseKey> => {
      await released;
      const key =
        state?.kind === "settled" ? state.key : err(new DatabaseKeyError("key-file-invalid"));
      return key.ok && key.value !== undefined ? ok(Buffer.from(key.value)) : key;
    },

    passphraseKey: async (): Promise<Buffer | undefined> => {
      await released;
      return state?.kind === "settled" && state.passphrase && state.key.ok && state.key.value
        ? Buffer.from(state.key.value)
        : undefined;
    },

    setPassphrase: (raw: unknown): Promise<StorageOutcome> =>
      answer("choose", async () => {
        const passphrase = passphraseSchema.safeParse(raw);
        if (!passphrase.success) return "failed";
        const { choice, key } = await createPassphraseChoice(passphrase.data);
        try {
          writeStorageChoice(choiceFile, choice);
        } catch (error) {
          key.fill(0);
          throw error;
        }
        rmSync(plainKeyFile, { force: true });
        settle(key, true);
        logger.info("storage protected with a passphrase", { operation: "start" });
        return "ready";
      }),

    storeUnprotected: (): Promise<StorageOutcome> =>
      answer("choose", async () => {
        const key = createUnprotectedKey(plainKeyFile);
        try {
          writeStorageChoice(choiceFile, { mode: "unprotected" });
        } catch (error) {
          key.fill(0);
          throw error;
        }
        settle(key);
        logger.info("storage kept without protection by choice", { operation: "start" });
        return "ready";
      }),

    unlock: (raw: unknown): Promise<StorageOutcome> =>
      answer("locked", async (current) => {
        const passphrase = unlockPassphraseSchema.safeParse(raw);
        if (current.kind !== "locked" || !passphrase.success) return "wrong-passphrase";
        const key = await keyForPassphrase(passphrase.data, current.choice);
        if (key === undefined) {
          logger.warn("storage unlock refused, wrong passphrase", { operation: "start" });
          return "wrong-passphrase";
        }
        settle(key, true);
        return "ready";
      }),

    dispose: (): void => {
      if (state?.kind === "settled" && state.key.ok) state.key.value?.fill(0);
    },
  };
};

export type StorageGate = ReturnType<typeof createStorageGate>;
