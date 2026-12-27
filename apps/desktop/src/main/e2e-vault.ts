declare const __POCHIMAIL_E2E_SEAM__: boolean | undefined;

import type { KeyVault } from "./storage-key.ts";

const testVault = (backend: string): KeyVault => ({
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (plain) => Buffer.from(plain, "utf8"),
  decryptStringAsync: async (cipher) => ({
    result: cipher.toString("utf8"),
    shouldReEncrypt: false,
  }),
  getSelectedStorageBackend: () => backend,
});

export const e2eVaultOr = (vault: KeyVault, argv: readonly string[]): KeyVault =>
  typeof __POCHIMAIL_E2E_SEAM__ !== "undefined" && __POCHIMAIL_E2E_SEAM__
    ? testVault(argv.includes("--password-store=basic") ? "basic_text" : "e2e_test_vault")
    : vault;
