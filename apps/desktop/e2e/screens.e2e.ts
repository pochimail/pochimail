import { expect, type Locator, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { COLOR_SCHEMES, skipUnlessBaselineOs } from "./baselines.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";
import { settledDocuments, settledSection } from "./settled-pages.ts";
import { checkWithNewMail } from "./test-support/whats-new.ts";

skipUnlessBaselineOs();

for (const colorScheme of COLOR_SCHEMES) {
  // Guards: an unintended change to a first-run screen (spacing, type, colour token) in this colour scheme.
  test(`onboarding screens, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({
      firstRun: true,
      colorScheme,
      exactSize: true,
    });
    try {
      const screens: readonly [name: string, route: string, ready: Locator][] = [
        [
          "connect",
          "/connect",
          page.getByRole("heading", { level: 1, name: copy("welcome.headline") }),
        ],
        ["setup", "/setup", page.getByRole("button", { name: copy("setup.start") })],
      ];
      for (const [name, route, ready] of screens) {
        await open(route);
        await expect(ready).toBeVisible();
        await expect.soft(page).toHaveScreenshot(`${name}-${colorScheme}.png`);
      }
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: an unintended change to a screen of the connected app in this colour scheme.
  test(`app screens after the first scan, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({
      firstRun: true,
      scanPaceMs: FIRST_SCAN_PACE_MS,
      colorScheme,
      exactSize: true,
    });
    try {
      await open("/connect");
      await walkToSetup(page);
      await startChecking(page);
      await waitForScan(page);
      await open("/overview");
      await waitForScan(page);
      const line = page.locator('[data-slot="scan-status-line"]');
      await expect.soft(page).toHaveScreenshot(`overview-${colorScheme}.png`);
      const screens: readonly [name: string, title: string][] = [
        ["notifications", copy("nav.cleanUp")],
        ["documents", copy("documents.title")],
        ["activity", copy("activity.title")],
        ["settings", copy("settings.title")],
      ];
      for (const [name, title] of screens) {
        // Activity adds the year to a day from another year: hold the demo's own year.
        if (name === "activity") await page.clock.setFixedTime(new Date("2026-12-01T12:00:00"));
        await page
          .getByRole("navigation", { name: copy("nav.label") })
          .getByRole("link", { name: title })
          .click();
        if (name === "notifications")
          await page.getByRole("main").locator('a[href*="move=notification"]').first().click();
        await expect(
          name === "notifications"
            ? page.getByRole("dialog", { name: copy("type.notification") })
            : page.getByRole("heading", { level: 1, name: title }),
        ).toBeVisible();
        if (name === "documents") await settledDocuments(page);
        if (name === "notifications") await settledSection(page);
        await expect.soft(page).toHaveScreenshot(`${name}-${colorScheme}.png`, { mask: [line] });
        if (name === "notifications") await page.keyboard.press("Escape");
      }
      await page.getByRole("button", { name: copy("switcher.add") }).click();
      await expect(page.getByRole("dialog", { name: copy("connect.title") })).toBeVisible();
      await expect.soft(page).toHaveScreenshot(`add-account-${colorScheme}.png`, { mask: [line] });
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: an unintended change to what Overview and the sidebar say after a check that brought new mail.
  test(`what is new after a check, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({
      firstRun: true,
      scanPaceMs: FIRST_SCAN_PACE_MS,
      colorScheme,
      exactSize: true,
    });
    try {
      await open("/connect");
      await walkToSetup(page);
      await startChecking(page);
      await waitForScan(page);
      await checkWithNewMail(page, open, "/overview");
      await expect(
        page
          .getByRole("list", { name: copy("overview.glance.title") })
          .getByText(copy("overview.glance.new"), { exact: false }),
      ).toBeVisible({ timeout: 30_000 });
      const line = page.locator('[data-slot="scan-status-line"]');
      await expect.soft(page).toHaveScreenshot(`overview-new-${colorScheme}.png`, { mask: [line] });
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });
}
