import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

const SIZES = [
  { width: 720, height: 560 },
  { width: 1100, height: 900 },
  { width: 1800, height: 1000 },
] as const;

// Guards: an Overview tab wider than the window, so the screen scrolls sideways (a chart's hidden table kept its own width).
test("both Overview tabs fit the window width at every size", async () => {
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
      for (const tab of [copy("overview.tab.mailbox"), copy("overview.tab.today")]) {
        await page.getByRole("tab", { name: tab }).click();
        await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
        const overflow = await screen.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        );
        expect(overflow, `${tab} at ${size.width}×${size.height}`).toBe(0);
      }
    }
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});
