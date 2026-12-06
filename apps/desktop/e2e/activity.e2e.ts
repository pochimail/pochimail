import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";

const SIZES = [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
] as const;

// Guards: an Activity screen wider than the window (sideways scrolling), its 30-day strip not read to assistive tech, or a filter that does nothing.
test("Activity fits the window with its 30-day strip, and Can undo filters the list", async () => {
  const { app, page, open, close, problems } = await launchApp();
  try {
    await open("/activity");
    await expect(
      page.getByRole("heading", { level: 1, name: copy("activity.title") }),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: /in 30 days/u })).toBeAttached();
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
    await page.getByRole("radio", { name: /^Can undo/u }).click();
    await expect(page.getByRole("radio", { name: /^Can undo/u })).toBeChecked();
    await expect(page.getByText(copy("activity.cantUndo"))).toHaveCount(0);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});
