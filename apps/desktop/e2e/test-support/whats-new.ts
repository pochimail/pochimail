import { expect, type Page } from "@playwright/test";
import { FIXTURE_NOW } from "@pochimail/testing/fixture-mailbox/generator";
import { copy } from "../copy.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function checkWithNewMail(
  page: Page,
  open: (route: string) => Promise<void>,
  route: string,
) {
  const check = new RegExp(`${copy("scan.line.checkAgain")}|${copy("scan.line.checkNow")}`);
  const checkNow = () =>
    page.locator('[data-slot="scan-status-line"]').getByRole("button", { name: check }).click();
  // A first scan can end on Setup, unseen: one watched check gives every account its starting point.
  await open(route);
  await checkNow();
  await expect
    .poll(() =>
      page.evaluate(
        () => Object.keys(JSON.parse(localStorage.getItem("pochimail.whatsNew") ?? "{}")).length,
      ),
    )
    .toBe(2);
  await page.evaluate(
    (startedAt) => {
      const key = "pochimail.whatsNew";
      const checks: Record<string, { startedAt: number }> = JSON.parse(
        window.localStorage.getItem(key) ?? "{}",
      );
      for (const check of Object.values(checks)) check.startedAt = startedAt;
      window.localStorage.setItem(key, JSON.stringify(checks));
    },
    FIXTURE_NOW - 3 * DAY_MS,
  );
  await open(route);
  await checkNow();
}
