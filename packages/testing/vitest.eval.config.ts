import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["src/eval/eval-gate.ts"], testTimeout: 120_000 } });
