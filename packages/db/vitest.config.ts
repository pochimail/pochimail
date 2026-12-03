import { defineConfig } from "vitest/config";

// Most tests open a fresh encrypted SQLite file, and every one closes and deletes it; a cold Windows runner stalls on that for several seconds (a hook took 17.6 s in the merge queue), so vitest's 5 s and 10 s defaults fail it without a regression. Same limits as apps/desktop.
export default defineConfig({
  test: { testTimeout: 30_000, hookTimeout: 30_000 },
});
