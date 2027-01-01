import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.ts",
  // Each test starts its own app with its own profile; one at a time keeps CI machines from skewing paced scans.
  workers: 1,
  retries: 0,
  timeout: 60_000,
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFileName}/{arg}{ext}",
  expect: {
    timeout: 15_000,
    toHaveScreenshot: {
      threshold: 0.1,
      maxDiffPixels: 0,
      animations: "disabled",
      caret: "hide",
    },
  },
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  outputDir: "./test-results",
});
