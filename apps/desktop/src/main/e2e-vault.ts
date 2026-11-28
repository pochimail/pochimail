declare const __POCHIMAIL_E2E_SEAM__: boolean | undefined;

import type { KeyVault } from "./storage-key.ts";

/**
 * The real-mode E2E's stand-in for the OS keychain on a runner that has none (#255): it wraps nothing, so it is only ever
 * handed out in a build made with the seam (main.ts). The secret vault around it (file, serialisation, errors) is the real one.
 */
const E2E_TEST_VAULT: KeyVault = {
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (plain) => Buffer.from(plain, "utf8"),
  decryptStringAsync: async (cipher) => ({
    result: cipher.toString("utf8"),
    shouldReEncrypt: false,
  }),
  getSelectedStorageBackend: () => "e2e_test_vault",
};

/** The OS keychain, except in a build made with the seam (a production build folds this to `vault` and drops the stand-in). */
export const e2eVaultOr = (vault: KeyVault): KeyVault =>
  typeof __POCHIMAIL_E2E_SEAM__ !== "undefined" && __POCHIMAIL_E2E_SEAM__ ? E2E_TEST_VAULT : vault;
