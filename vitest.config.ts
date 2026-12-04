import { defineConfig } from "vitest/config";
import floors from "./packages/ci/coverage-floors.json" with { type: "json" };

// One run over every package (`pnpm coverage`): contract and integration suites live in @pochimail/testing, so a package measured alone under-reports its adapters. Each package keeps its own vitest.config.ts as a project.
export default defineConfig({
  test: {
    projects: ["apps/*", "packages/*"],
    coverage: {
      provider: "v8",
      include: ["apps/*/src/**/*.{ts,tsx}", "packages/*/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.*",
        "**/*.d.ts",
        "**/*.stories.*",
        "**/testing/**",
        "packages/testing/**",
        // Repository checks, run as scripts and unmeasured before they moved here.
        "packages/ci/**",
        // Rendered inside a separate Vite SSR bundle, where v8 cannot see it; its build and `check` are tested instead.
        "apps/website/**",
      ],
      reporter: ["text-summary", "html", "lcov"],
      reportsDirectory: "coverage",
      thresholds: floors,
    },
  },
});
