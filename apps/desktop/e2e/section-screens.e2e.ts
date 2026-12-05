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

/** Connects the demo account, starts the first scan and waits for it to end (or not, for the empty section). */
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
  await running.open("/welcome");
  await walkToSetup(running.page);
  await startChecking(running.page);
  if (options.scanEnds)
    await expect(running.page.locator('[data-slot="scan-status-line"]')).toHaveAttribute(
      "data-status",
      "done",
      { timeout: 240_000 },
    );
  // The 720px window shows the sidebar as an icon rail: open the section by its route.
  await running.open("/type/newsletter");
  return running;
}

for (const colorScheme of COLOR_SCHEMES) {
  for (const size of SIZES) {
    // Guards: an unintended change to a section's map, list or plan bar at this window size and colour scheme.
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
        for (const view of ["map", "list"] as const) {
          await page.getByRole("tab", { name: copy(`section.view.${view}`) }).click();
          await expect(
            page.getByRole("region", { name: copy("section.plan.label") }),
          ).toBeVisible();
          await settledSection(page);
          // A clicked tab keeps the keyboard focus ring; the picture is of the screen at rest.
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          await expect
            .soft(page)
            .toHaveScreenshot(`section-${view}-${size.width}x${size.height}-${colorScheme}.png`, {
              mask: [line],
            });
        }
        expect(running.problems).toEqual([]);
      } finally {
        await running.close();
      }
    });
  }
}

// Guards: an empty section that shows a map, groups or a plan with nothing in them.
test("an empty section", async () => {
  const running = await connected({
    colorScheme: "light",
    size: SIZES[0],
    scanPaceMs: 600_000,
    scanEnds: false,
  });
  try {
    await expect(running.page.getByText(copy("state.emptyCategory.title"))).toBeVisible();
    await expect(running.page).toHaveScreenshot("section-empty-light.png", {
      mask: [running.page.locator('[data-slot="scan-status-line"]')],
    });
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
