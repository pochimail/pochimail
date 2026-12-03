import { defineConfig } from "vitest/config";

// On cold Windows merge-queue runners the afterEach that closes and deletes the database hit the 10 s hook timeout after the 6,000-message sender-groups-scale test (17.6 s in total; job 144254584657); earlier queue runs had small db tests hit the 5 s test timeout (run 46229968280). Same limits as apps/desktop.
export default defineConfig({
  test: { testTimeout: 30_000, hookTimeout: 30_000 },
});
