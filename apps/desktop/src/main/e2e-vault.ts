declare const __POCHIMAIL_E2E_SEAM__: boolean | undefined;

import type { KeyVault } from "./storage-key.ts";

const E2E_TEST_VAULT: KeyVault = {
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (plain) => Buffer.from(plain, "utf8"),
  decryptStringAsync: async (cipher) => ({
    result: cipher.toString("utf8"),
    shouldReEncrypt: false,
  }),
  getSelectedStorageBackend: () => "e2e_test_vault",
};

export const e2eVaultOr = (vault: KeyVault): KeyVault =>
  typeof __POCHIMAIL_E2E_SEAM__ !== "undefined" && __POCHIMAIL_E2E_SEAM__ ? E2E_TEST_VAULT : vault;
