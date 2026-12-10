import { expect, test } from "@playwright/test";
import { type ColorScheme, launchApp } from "./app.ts";
import { COLOR_SCHEMES, skipUnlessBaselineOs } from "./baselines.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

skipUnlessBaselineOs();

const SIZES = [
  { width: 1280, height: 900 },
  { width: 720, height: 560 },
] as const;

async function cleanupAfterScan(
  colorScheme: ColorScheme,
  size: { readonly width: number; readonly height: number },
) {
  const running = await launchApp({
    firstRun: true,
    exactSize: true,
    colorScheme,
    size,
    scanPaceMs: FIRST_SCAN_PACE_MS,
  });
  await running.open("/connect");
  await walkToSetup(running.page);
  await startChecking(running.page);
  await waitForScan(running.page);
  await running.open("/cleanup");
  return running;
}

async function shot(running: Awaited<ReturnType<typeof cleanupAfterScan>>, name: string) {
  const { page } = running;
  await expect(page.getByRole("heading", { level: 1, name: copy("nav.cleanUp") })).toBeVisible();
  await expect(page.locator('[data-slot="move-row"]').first()).toBeVisible();
  await expect
    .soft(page)
    .toHaveScreenshot(name, { mask: [page.locator('[data-slot="scan-status-line"]')] });
  expect(running.problems).toEqual([]);
}

for (const colorScheme of COLOR_SCHEMES) {
  for (const size of SIZES) {
    // Guards: an unintended change to the Clean up page at this window size and colour scheme.
    test(`clean up at ${size.width}x${size.height}, ${colorScheme}`, async () => {
      const running = await cleanupAfterScan(colorScheme, size);
      try {
        await shot(running, `cleanup-${size.width}x${size.height}-${colorScheme}.png`);
      } finally {
        await running.close();
      }
    });
  }
}

// Guards: one account's small mailbox that loses the bar, its keys or a move.
test("clean up of one account", async () => {
  const running = await cleanupAfterScan("light", SIZES[0]);
  try {
    const { page } = running;
    const switcher = page.locator('[data-slot="account-switcher-trigger"]');
    await switcher.click();
    await page.locator('[data-slot="account-switcher-item"]').nth(1).click();
    await expect(
      page.getByText(copy("cleanup.accounts", { count: 2 }), { exact: false }),
    ).toHaveCount(0);
    await expect(switcher).toBeFocused();
    await switcher.blur();
    await shot(running, "cleanup-small-light.png");
  } finally {
    await running.close();
  }
});

// Guards: a row whose title, the widest part of the row, does not open the section its button names.
test("a click on a move's title opens its section", async () => {
  const running = await cleanupAfterScan("light", SIZES[0]);
  try {
    const { page } = running;
    const title = page.locator('[data-slot="move-title"]').first();
    await expect(title).toHaveText(copy("cleanup.move.unsubscribe", { count: 2 }));
    const box = await title.boundingBox();
    if (box === null) throw new Error("the move title has no box");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(
      page.getByRole("heading", { level: 1, name: copy("type.newsletter") }),
    ).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
