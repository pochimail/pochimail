import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";

const SIZES = [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
] as const;

// Guards: an Activity screen or sheet wider than the window, a tile that does not filter and clear, or a row that opens nothing.
test("Activity fits the window, its tiles filter, and a row opens its senders", async () => {
  const { app, page, open, close, problems } = await launchApp();
  try {
    await open("/activity");
    await expect(
      page.getByRole("heading", { level: 1, name: copy("activity.title") }),
    ).toBeVisible();
    const screen = page.locator('[data-slot="sidebar-inset"]');
    const trash = page.getByRole("button", {
      name: new RegExp(`^${copy("activity.tile.trash")}`, "u"),
    });
    await trash.click();
    await expect(trash).toHaveAttribute("aria-pressed", "true");
    await trash.click();
    await expect(trash).toHaveAttribute("aria-pressed", "false");
    const sheet = page.getByRole("dialog");
    for (const size of SIZES) {
      await app.evaluate(({ BrowserWindow }, next) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(next.width, next.height);
      }, size);
      await page.waitForFunction((next) => innerWidth === next.width, size);
      const fits = (element: Element) => element.scrollWidth - element.clientWidth;
      expect(await screen.evaluate(fits), `${size.width}×${size.height}`).toBe(0);
      await page.getByRole("button", { name: /^Archived [\d,]+ emails/u }).click();
      await expect(sheet.getByRole("button", { pressed: true }).first()).toBeVisible();
      expect(await sheet.evaluate(fits), `sheet ${size.width}×${size.height}`).toBe(0);
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
    }
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});
