import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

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
    await open("/welcome");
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
