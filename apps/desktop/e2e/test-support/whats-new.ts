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
  // Setup may also have recorded some already, so wait for this check's own record of both: one that
  // ends after the date below is changed would put it back.
  const recorded = () =>
    page.evaluate(() => {
      const checks: Record<string, { startedAt: number }> = JSON.parse(
        window.localStorage.getItem("pochimail.whatsNew") ?? "{}",
      );
      return Object.entries(checks).map(([id, check]) => `${id}@${check.startedAt}`);
    });
  await open(route);
  const before = new Set(await recorded());
  await checkNow();
  await expect.poll(async () => (await recorded()).filter((at) => !before.has(at)).length).toBe(2);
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
