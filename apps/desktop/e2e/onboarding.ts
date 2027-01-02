import { expect, type Page } from "@playwright/test";
import { copy } from "./copy.ts";

/** Closes the question an account not yet read opens over the app. */
export async function notNow(page: Page): Promise<void> {
  const asked = page.getByRole("dialog", { name: copy("readDepth.title") });
  await asked.getByRole("button", { name: copy("connect.cancel") }).click();
  await expect(asked).toBeHidden();
}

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
  await notNow(page);
  await page.getByRole("button", { name: copy("switcher.add") }).click();
  const dialog = page.getByRole("dialog", { name: copy("connect.title") });
  await dialog.getByRole("button", { name: copy("connect.choose") }).click();
  await page.getByRole("menuitem", { name: "Outlook" }).click();
  await notNow(page);
  await expect(page.getByRole("heading", { level: 1, name: copy("overview.title") })).toBeVisible();
  await open("/setup");
  // Named once the accounts are read: a start before that can finish a read nothing listens to.
  await expect(page.getByRole("heading", { name: copy("setup.connected") })).toBeVisible();
  await expect(setup).toBeVisible();
}

/** Starts the read from Setup, asking for everything of each account. */
export async function startChecking(page: Page): Promise<void> {
  await page.getByRole("button", { name: copy("setup.start") }).click();
  const asked = page.getByRole("dialog", { name: copy("readDepth.title") });
  const overview = page.getByRole("heading", { level: 1, name: copy("overview.title") });
  await expect(async () => {
    if (await asked.isVisible()) {
      await asked.getByRole("radio", { name: copy("readDepth.all") }).click({ timeout: 1_000 });
      await asked.getByRole("button", { name: copy("setup.start") }).click({ timeout: 1_000 });
    }
    await expect(overview).toBeVisible({ timeout: 500 });
  }).toPass();
}

export const FIRST_SCAN_PACE_MS = 50;

export async function waitForScan(page: Page): Promise<void> {
  await expect(page.locator('[data-slot="scan-status-line"]')).toHaveAttribute(
    "data-status",
    "done",
    { timeout: 30_000 },
  );
}
