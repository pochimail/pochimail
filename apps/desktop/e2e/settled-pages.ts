import type { Page } from "@playwright/test";

/** Waits until the pages drawn on this device have stopped arriving: they are made one at a time. */
export async function settledPages(page: Page): Promise<void> {
  const count = () => page.locator('[data-slot="doc-preview"] img').count();
  let steady = 0;
  let last = -1;
  for (let tries = 0; steady < 4 && tries < 100; tries += 1) {
    await page.waitForTimeout(250);
    const now = await count();
    steady = now === last ? steady + 1 : 0;
    last = now;
  }
}

/** Waits until a cleanup section shows Pochi's line and every map box has its sender's name (names are read live). */
export async function settledSection(page: Page): Promise<void> {
  await page.locator('[data-slot="pochi-line"]').waitFor();
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll('[data-slot="sender-box"]')].some((box) =>
        box.textContent?.startsWith("…"),
      ),
  );
}
