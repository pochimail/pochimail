import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { e2eVaultOr } from "./e2e-vault.ts";
import type { KeyVault } from "./storage-key.ts";

const real: KeyVault = {
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async () => Buffer.alloc(0),
  decryptStringAsync: async () => ({ result: "", shouldReEncrypt: false }),
};

afterEach(() => vi.unstubAllGlobals());

// Guards: an E2E run that reaches the machine's keychain, or a release build that does not use it.
it("replaces the real vault in E2E builds only", () => {
  expect(e2eVaultOr(real, [])).toBe(real);
  vi.stubGlobal("__POCHIMAIL_E2E_SEAM__", true);
  expect(e2eVaultOr(real, [])).not.toBe(real);
  expect(e2eVaultOr(real, []).getSelectedStorageBackend?.()).toBe("e2e_test_vault");
  expect(e2eVaultOr(real, ["--password-store=basic"]).getSelectedStorageBackend?.()).toBe(
    "basic_text",
  );
});

// Guards: a main-process caller handed safeStorage directly, which E2E builds would then use.
it("main.ts names safeStorage only to import it and to wrap it", () => {
  const source = readFileSync(join(import.meta.dirname, "main.ts"), "utf8");
  expect(source.match(/\bsafeStorage\b.*/g)).toEqual([
    "safeStorage,",
    "safeStorage, process.argv);",
  ]);
});
