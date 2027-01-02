import { expect, type Page } from "@playwright/test";
import { copy } from "./copy.ts";

/** Connects the demo's two fixture accounts, one sign-in each, and ends on Setup. */
export async function walkToSetup(page: Page): Promise<void> {
  const setup = page.getByRole("button", { name: copy("setup.start") });
  await page.getByRole("button", { name: copy("connect.provider", { provider: "Gmail" }) }).click();
  await expect(setup).toBeVisible();
  const base = page.url().split("#")[0] ?? page.url();
  const open = async (route: string) => {
    await page.goto(`${base}#${route}`);
    await page.reload();
  };
  await open("/settings");
  await page.getByRole("button", { name: copy("switcher.add") }).click();
  const dialog = page.getByRole("dialog", { name: copy("connect.title") });
  await dialog.getByRole("button", { name: copy("connect.choose") }).click();
  await page.getByRole("menuitem", { name: "Outlook" }).click();
  await expect(page.getByRole("heading", { level: 1, name: copy("overview.title") })).toBeVisible();
  await open("/setup");
  // Named once the accounts are read: a start before that can finish a read nothing listens to.
  await expect(page.getByRole("heading", { name: copy("setup.connected") })).toBeVisible();
  await expect(setup).toBeVisible();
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
