import { expect, type Page, test } from "@playwright/test";
import { t } from "@pochimail/ui/i18n/format.ts";
import { launchApp } from "./app.ts";

const MINIMUM = { width: 720, height: 560 } as const;

/** Elements (visually hidden labels, 1px wide, aside) whose text is wider than their box, and a page wider than the window: what a long French or Japanese label does to a layout. */
async function overflows(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth)
      found.push("page scrolls sideways");
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      const style = getComputedStyle(el);
      if (style.display === "inline" || style.visibility === "hidden") continue;
      const clipped = el.scrollWidth > el.clientWidth + 1;
      const hides = style.overflowX === "hidden" || style.textOverflow === "ellipsis";
      if (clipped && hides && el.clientWidth > 2)
        found.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").slice(0, 40)}"`);
    }
    return found;
  });
}

for (const locale of ["fr", "ja"] as const) {
  // Guards: a French or Japanese label wider than its container, clipped or pushing the page sideways at the smallest window.
  test(`Welcome, Overview, Activity and Settings fit the minimum window in ${locale}`, async () => {
    const welcome = await launchApp({ firstRun: true, locale });
    try {
      await welcome.app.evaluate(
        ({ BrowserWindow }, size) =>
          BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height),
        MINIMUM,
      );
      await welcome.open("/connect");
      await expect(
        welcome.page.getByRole("heading", {
          level: 1,
          name: t("welcome.headline", undefined, { locale }),
        }),
      ).toBeVisible();
      expect(await overflows(welcome.page)).toEqual([]);
      expect(welcome.problems).toEqual([]);
    } finally {
      await welcome.close();
    }

    const running = await launchApp({ locale });
    try {
      await running.app.evaluate(
        ({ BrowserWindow }, size) =>
          BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height),
        MINIMUM,
      );
      for (const [route, key] of [
        ["/overview", "overview.title"],
        ["/activity", "activity.title"],
        ["/settings", "settings.title"],
      ] as const) {
        await running.open(route);
        await expect(
          running.page.getByRole("heading", { level: 1, name: t(key, undefined, { locale }) }),
        ).toBeVisible();
        expect(await overflows(running.page), route).toEqual([]);
      }
      expect(running.problems).toEqual([]);
    } finally {
      await running.close();
    }
  });
}
