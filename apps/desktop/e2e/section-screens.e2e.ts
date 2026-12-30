import { expect, test } from "@playwright/test";
import { type ColorScheme, launchApp } from "./app.ts";
import { COLOR_SCHEMES, skipUnlessBaselineOs } from "./baselines.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, walkToSetup } from "./onboarding.ts";
import { settledSection } from "./settled-pages.ts";

skipUnlessBaselineOs();

const SIZES = [
  { width: 1280, height: 900 },
  { width: 720, height: 560 },
] as const;

async function connected(options: {
  readonly colorScheme: ColorScheme;
  readonly size: { readonly width: number; readonly height: number };
  readonly scanPaceMs: number;
  readonly scanEnds: boolean;
}) {
  const running = await launchApp({
    firstRun: true,
    exactSize: true,
    colorScheme: options.colorScheme,
    size: options.size,
    scanPaceMs: options.scanPaceMs,
  });
  await running.open("/connect");
  await walkToSetup(running.page);
  await startChecking(running.page);
  if (options.scanEnds)
    await expect(running.page.locator('[data-slot="scan-status-line"]')).toHaveAttribute(
      "data-status",
      "done",
      { timeout: 240_000 },
    );
  await running.open("/cleanup?move=newsletter");
  return running;
}

for (const colorScheme of COLOR_SCHEMES) {
  for (const size of SIZES) {
    // Guards: an unintended change to a section's list or plan bar at this window size and colour scheme.
    test(`newsletters at ${size.width}x${size.height}, ${colorScheme}`, async () => {
      const running = await connected({
        colorScheme,
        size,
        scanPaceMs: FIRST_SCAN_PACE_MS,
        scanEnds: true,
      });
      const { page } = running;
      const line = page.locator('[data-slot="scan-status-line"]');
      try {
        await expect(page.getByRole("region", { name: copy("section.plan.label") })).toBeVisible();
        await settledSection(page);
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await expect
          .soft(page)
          .toHaveScreenshot(`section-list-${size.width}x${size.height}-${colorScheme}.png`, {
            mask: [line],
          });
        expect(running.problems).toEqual([]);
      } finally {
        await running.close();
      }
    });
  }
}

// Guards: an opened move that shows groups, a plan or an empty state before the first read ends.
test("an opened move during the first read", async () => {
  const running = await connected({
    colorScheme: "light",
    size: SIZES[0],
    scanPaceMs: 600_000,
    scanEnds: false,
  });
  try {
    const panel = running.page.getByRole("dialog");
    await expect(panel.getByText(copy("cleanup.reading.title", { count: 0 }))).toBeVisible();
    await expect(running.page.getByRole("checkbox")).toHaveCount(0);
    await expect(running.page).toHaveScreenshot("section-reading-light.png", {
      mask: [running.page.locator('[data-slot="scan-status-line"]')],
    });
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
