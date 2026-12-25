import type { Page } from "@playwright/test";

export async function settledDocuments(page: Page): Promise<void> {
  const report = () =>
    page.evaluate(() =>
      JSON.stringify({
        disabled: [...document.querySelectorAll("main button:disabled")].map((b) => b.textContent),
        main: document.querySelector("main")?.textContent?.slice(0, 250),
      }),
    );
  setTimeout(() => void report().then(console.log, console.log), 20_000).unref();
  await page.waitForFunction(
    () =>
      document.querySelector('main [data-slot="skeleton"]') === null &&
      document.querySelector('[role="tabpanel"] button:disabled') === null &&
      [...document.querySelectorAll('[role="tabpanel"] li [title]')].every(
        (sender) => (sender.getAttribute("title") ?? "").trim() !== "",
      ),
  );
}

export async function settledSection(page: Page): Promise<void> {
  await page.locator('[data-slot="section-status"]:not([aria-busy="true"])').waitFor();
  await page.waitForFunction(() => document.querySelector("li[data-row] .animate-pulse") === null);
}
