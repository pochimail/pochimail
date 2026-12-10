import type { Page } from "@playwright/test";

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

export async function settledSection(page: Page): Promise<void> {
  await page.locator('[data-slot="pochi-line"]').waitFor();
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-slot="pochi-line"] [data-slot="pochi-presence"]')
        ?.getAttribute("data-state") !== "thinking",
  );
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll('[data-slot="sender-box"]')].some((box) =>
        box.textContent?.startsWith("…"),
      ),
  );
}
