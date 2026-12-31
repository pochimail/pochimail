import { expect, type Page } from "@playwright/test";
import { copy } from "./copy.ts";

export async function walkToSetup(page: Page): Promise<void> {
  await page.getByRole("button", { name: copy("connect.provider", { provider: "Gmail" }) }).click();
  await expect(page.getByRole("button", { name: copy("setup.start") })).toBeVisible();
}

export async function startChecking(page: Page): Promise<void> {
  const start = page.getByRole("button", { name: copy("setup.start") });
  await start.click();
  await expect(page.getByRole("heading", { level: 1, name: copy("overview.title") })).toBeVisible();
}

export const FIRST_SCAN_PACE_MS = 50;

export async function waitForScan(page: Page): Promise<void> {
  await expect(page.locator('[data-slot="scan-status-line"]')).toHaveAttribute(
    "data-status",
    "done",
    { timeout: 30_000 },
  );
}
