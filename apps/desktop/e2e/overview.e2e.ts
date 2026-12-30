import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";
import { checkWithNewMail } from "./test-support/whats-new.ts";

const SIZES = [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
  { width: 1100, height: 900 },
  { width: 1800, height: 1000 },
] as const;

// Guards: an Overview wider than the window, so the screen scrolls sideways, or the plan and the ledger not both on it.
test("the Overview fits the window width at every size, with the plan and Your mailbox", async () => {
  const { app, page, open, close, problems } = await launchApp({
    firstRun: true,
    scanPaceMs: FIRST_SCAN_PACE_MS,
  });
  try {
    await open("/connect");
    await walkToSetup(page);
    await startChecking(page);
    await waitForScan(page);
    const screen = page.locator('[data-slot="sidebar-inset"]');
    for (const size of SIZES) {
      await app.evaluate(({ BrowserWindow }, next) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(next.width, next.height);
      }, size);
      await page.waitForFunction((next) => innerWidth === next.width, size);
      await expect(
        page.getByRole("heading", { name: copy("overview.mailbox.title") }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { name: copy("overview.plan.title") })).toBeVisible();
      await expect(page.getByRole("tablist")).toHaveCount(0);
      const overflow = await screen.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      );
      expect(overflow, `${size.width}×${size.height}`).toBe(0);
    }
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: a Waiting on you sheet wider or taller than a 1024x768 window, or one that lists nobody though the row counts people.
test("Waiting on you opens a sheet of who waits, oldest first, that fits a 1024x768 window", async () => {
  const { app, page, open, close, problems } = await launchApp({
    firstRun: true,
    scanPaceMs: FIRST_SCAN_PACE_MS,
  });
  try {
    await open("/connect");
    await walkToSetup(page);
    await startChecking(page);
    await waitForScan(page);
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(1024, 768);
    });
    await page.waitForFunction(() => innerWidth === 1024);
    const height = await page.evaluate(() => innerHeight);
    await page.getByRole("button", { name: /^See all/ }).click();
    const sheet = page.getByRole("dialog", { name: copy("waiting.title.waiting") });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("listitem").first()).toBeVisible();
    const box = await sheet.boundingBox();
    expect(box && box.y >= 0 && box.y + box.height <= height && box.x + box.width <= 1024).toBe(
      true,
    );
    expect(await sheet.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    const row = sheet.getByRole("listitem").first().getByRole("button");
    await row.focus();
    await page.keyboard.press("Enter");
    const back = page
      .getByRole("dialog")
      .getByRole("button", { name: copy("waiting.title.waiting") });
    await expect(back).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(row).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: a check that ends without saying what came in, a toast on Overview itself, badges that never clear, or a second scan bar.
test("after a check with new mail: a toast elsewhere, sage badges until opened, and Overview says what came in", async () => {
  const { app, page, open, close, problems } = await launchApp({
    firstRun: true,
    scanPaceMs: FIRST_SCAN_PACE_MS,
  });
  try {
    await open("/connect");
    await walkToSetup(page);
    await startChecking(page);
    await waitForScan(page);
    await checkWithNewMail(page, open, "/activity");
    const nav = page.getByRole("navigation", { name: copy("nav.label") });
    await expect(page.getByText(/^Check done: \d+ new emails?$/)).toBeVisible({ timeout: 30_000 });
    await expect(nav.locator('[data-slot="sidebar-menu-new"]').first()).toBeVisible();
    expect(await page.locator('[data-slot="scan-progress"]').count()).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: copy("new.toastAction") }).click();
    const glance = page.getByRole("list", { name: copy("overview.glance.title") });
    await expect(glance.getByText(copy("overview.glance.new"), { exact: false })).toBeVisible();
    const total = Number(
      (await glance.locator('[data-slot="glance-value"]').first().textContent())?.replace(
        /\D/g,
        "",
      ),
    );
    const fresh = await page
      .getByRole("region", { name: copy("overview.mailbox.title") })
      .getByText(/^\+\d+$/)
      .allTextContents();
    const sum = fresh.reduce((all, badge) => all + Number(badge.replace(/\D/g, "")), 0);
    expect(sum).toBeGreaterThan(0);
    expect(sum).toBeLessThanOrEqual(total);
    const screen = page.locator('[data-slot="sidebar-inset"]');
    for (const size of SIZES) {
      await app.evaluate(({ BrowserWindow }, next) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(next.width, next.height);
      }, size);
      await page.waitForFunction((next) => innerWidth === next.width, size);
      const overflow = await screen.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      );
      expect(overflow, `${size.width}×${size.height}`).toBe(0);
    }
    const badges = await nav.locator('[data-slot="sidebar-menu-new"]').count();
    const first = nav.locator('[data-slot="sidebar-menu-new"]').first();
    await first.locator("xpath=ancestor::a").click();
    await expect(nav.locator('[data-slot="sidebar-menu-new"]')).toHaveCount(badges - 1);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});
