import { expect, type Page } from "@playwright/test";
import { copy } from "./copy.ts";

/** Welcome → Connect (the fixture account answers instead of Google) → Setup, ready to start checking. */
export async function walkToSetup(page: Page): Promise<void> {
  await page.getByRole("link", { name: copy("welcome.cta") }).click();
  await page.getByRole("button", { name: copy("connect.gmail") }).click();
  await expect(page.getByRole("button", { name: copy("setup.start") })).toBeVisible();
}

/** Setup → Overview: the click on Start needs no prior focus, because focus changes do not move the page. */
export async function startChecking(page: Page): Promise<void> {
  const start = page.getByRole("button", { name: copy("setup.start") });
  await start.click();
  await expect(page.getByRole("heading", { level: 1, name: copy("overview.title") })).toBeVisible();
}

/** A page every 50 ms keeps the first scan of the small fixture running for about a second, so the shell is mounted before it ends. */
export const FIRST_SCAN_PACE_MS = 50;

/** The first scan has ended: the sidebar's status line says so for the next minute. */
export async function waitForScan(page: Page): Promise<void> {
  await expect(page.locator('[data-slot="scan-status-line"]')).toHaveAttribute(
    "data-status",
    "done",
    { timeout: 30_000 },
  );
}
