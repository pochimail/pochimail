import type { Page } from "@playwright/test";

export async function settledDocuments(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      document.querySelector('main [data-slot="skeleton"]') === null &&
      document.querySelector('main [data-slot="pochi-presence"][data-state="thinking"]') === null &&
      [...document.querySelectorAll('[role="tabpanel"] li [title]')].every(
        (sender) => (sender.getAttribute("title") ?? "").trim() !== "",
      ),
  );
}

export async function settledSection(page: Page): Promise<void> {
  await page.locator('[data-slot="section-status"]:not([aria-busy="true"])').waitFor();
  await page.waitForFunction(() => document.querySelector("li[data-row] .animate-pulse") === null);
}
