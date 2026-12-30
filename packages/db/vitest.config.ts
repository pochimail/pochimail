import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Guards: wall-clock budgets failing because other tests hold the CPU. One file at a time, after every other project.
    fileParallelism: false,
    sequence: { groupOrder: 1 },
  },
});
