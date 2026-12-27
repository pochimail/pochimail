import { existsSync, readFileSync } from "node:fs";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import { SecretStoreError } from "#shared/secret-error.ts";
import { writeFileAtomic } from "./atomic-write.ts";
import { isSealed, seal, unseal } from "./secret-seal.ts";
import { type KeyProtection, type KeyVault, keyProtection } from "./storage-key.ts";

export const SECRETS_FILE = "secrets.json";

export type SecretVault = {
  get: (key: string) => Promise<Result<string | null, SecretStoreError>>;
  set: (key: string, value: string) => Promise<Result<void, SecretStoreError>>;
  remove: (key: string) => Promise<Result<void, SecretStoreError>>;
  protection: () => Promise<KeyProtection>;
  /** Reads every entry, so one due for re-encryption moves now rather than at its next use. */
  readAll: () => Promise<void>;
};

type Entries = Record<string, string>;

export const createSecretVault = (options: {
  vault: KeyVault;
  file: string;
  platform: NodeJS.Platform;
  passphraseKey?: () => Promise<Buffer | undefined>;
  logger?: Logger;
}): SecretVault => {
  const { vault, file, platform, logger } = options;
  const passphraseKey = options.passphraseKey ?? (async () => undefined);
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task);
    queue = Promise.allSettled([next]);
    return next;
  };
  const fail = (
    operation: string,
    error: SecretStoreError,
    cause?: unknown,
  ): Result<never, SecretStoreError> => {
    const why = cause === undefined ? "" : `, ${causeName(cause)}`;
    logger?.warn(`secret store ${operation} failed (${error.reason.replaceAll("-", " ")}${why})`, {
      code: "storage.failed",
    });
    return err(error);
  };

  const load = (): Entries | undefined => {
    if (!existsSync(file)) return {};
    try {
      const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (typeof parsed !== "object" || parsed === null) return undefined;
      const entries = (parsed as { entries?: unknown }).entries;
      if (typeof entries !== "object" || entries === null) return undefined;
      const result: Entries = {};
      for (const [name, wrapped] of Object.entries(entries)) {
        if (typeof wrapped !== "string") return undefined;
        result[name] = wrapped;
      }
      return result;
    } catch {
      return undefined;
    }
  };
  const save = (entries: Entries): void =>
    writeFileAtomic(file, JSON.stringify({ version: 1, entries }));
  const wrap = async (name: string, value: string): Promise<string | undefined> => {
    const { level } = await keyProtection(vault, platform);
    if (level === "os-keychain") return (await vault.encryptStringAsync(value)).toString("base64");
    if (level !== "basic-text") return undefined;
    const key = await passphraseKey();
    if (key === undefined) return undefined;
    try {
      return seal(key, name, value);
    } finally {
      key.fill(0);
    }
  };
  const unwrap = async (name: string, stored: string): Promise<string | undefined> => {
    if (!isSealed(stored)) {
      if ((await keyProtection(vault, platform)).level === "unavailable") return undefined;
      const { result, shouldReEncrypt } = await vault.decryptStringAsync(
        Buffer.from(stored, "base64"),
      );
      const rewrapped = shouldReEncrypt ? await wrap(name, result) : undefined;
      if (rewrapped !== undefined) save({ ...load(), [name]: rewrapped });
      return result;
    }
    const key = await passphraseKey();
    if (key === undefined) return undefined;
    try {
      return unseal(key, name, stored);
    } finally {
      key.fill(0);
    }
  };

  const secrets: SecretVault = {
    protection: () => keyProtection(vault, platform),
    readAll: async () => {
      for (const name of Object.keys(load() ?? {})) await secrets.get(name);
    },
    get: (key) =>
      serial(async () => {
        const entries = load();
        if (entries === undefined) return fail("get", new SecretStoreError("corrupted"));
        const wrapped = entries[key];
        if (wrapped === undefined) return ok(null);
        try {
          const value = await unwrap(key, wrapped);
          return value === undefined
            ? fail("get", new SecretStoreError("protection-unavailable"))
            : ok(value);
        } catch (cause) {
          return fail("get", new SecretStoreError("corrupted"), cause);
        }
      }),
    set: (key, value) =>
      serial(async () => {
        const entries = load();
        if (entries === undefined) return fail("set", new SecretStoreError("corrupted"));
        try {
          const wrapped = await wrap(key, value);
          if (wrapped === undefined)
            return fail("set", new SecretStoreError("protection-unavailable"));
          entries[key] = wrapped;
          save(entries);
          return ok(undefined);
        } catch (cause) {
          return fail("set", new SecretStoreError("failed"), cause);
        }
      }),
    remove: (key) =>
      serial(async () => {
        const entries = load();
        if (entries === undefined) return fail("remove", new SecretStoreError("corrupted"));
        if (!(key in entries)) return ok(undefined);
        try {
          delete entries[key];
          save(entries);
          return ok(undefined);
        } catch (cause) {
          return fail("remove", new SecretStoreError("failed"), cause);
        }
      }),
  };
  return secrets;
};
