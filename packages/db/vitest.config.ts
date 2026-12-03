import { defineConfig } from "vitest/config";

// On cold Windows merge-queue runners, closing and deleting the encrypted file after the 6,000-message sender-groups-scale test exceeded the 10 s hookTimeout, and small tests that open a fresh encrypted file exceeded the 5 s testTimeout. Same limits as apps/desktop.
export default defineConfig({
  test: { testTimeout: 30_000, hookTimeout: 30_000 },
});
