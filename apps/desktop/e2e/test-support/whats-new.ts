import type { Page } from "@playwright/test";
import { FIXTURE_NOW } from "@pochimail/testing/fixture-mailbox/generator";
import { copy } from "../copy.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * After the first scan, moves each account's last check back to three days before the fixture's newest mail, so the
 * next check counts that mail as new; then starts that check from `route`.
 */
export async function checkWithNewMail(
  page: Page,
  open: (route: string) => Promise<void>,
  route: string,
) {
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
  const check = new RegExp(`${copy("scan.line.checkAgain")}|${copy("scan.line.checkNow")}`);
  await page.locator('[data-slot="scan-status-line"]').getByRole("button", { name: check }).click();
}
