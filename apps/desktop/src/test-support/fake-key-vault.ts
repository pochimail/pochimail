import type { KeyVault } from "#main/storage-key.ts";

export const fakeVault = (overrides: Partial<KeyVault> = {}): KeyVault => ({
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (plain) => Buffer.from(`wrapped:${plain}`),
  decryptStringAsync: async (cipher) => ({
    result: cipher.toString().replace("wrapped:", ""),
    shouldReEncrypt: false,
  }),
  ...overrides,
});

export const basicTextVault = (): KeyVault =>
  fakeVault({ getSelectedStorageBackend: () => "basic_text" });
