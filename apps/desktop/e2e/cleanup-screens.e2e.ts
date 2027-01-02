import { expect, test } from "@playwright/test";
import { type AppOptions, type ColorScheme, launchApp } from "./app.ts";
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
  options: AppOptions = {},
) {
  const running = await launchApp({
    ...options,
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
    await expect(title).toContainText(copy("cleanup.move.unsubscribe", { count: 2 }));
    // Measured only once the row has its action: before that the title is wider and sits lower.
    await expect(page.locator('[data-slot="move-row"]').first().getByRole("link")).toBeVisible();
    const box = await title.boundingBox();
    if (box === null) throw new Error("the move title has no box");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("dialog", { name: copy("type.newsletter") })).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

const READING_PACE_MS = 3000;

// Guards: a move offered while the first read is paused, or a paused read with no Resume in a narrow window.
test("clean up while the first read is paused", async () => {
  const running = await launchApp({
    exactSize: true,
    colorScheme: "light",
    size: SIZES[0],
    scanPaceMs: READING_PACE_MS,
  });
  try {
    const { app, page } = running;
    // Both demo accounts are connected already: a connect would start its own read, ahead of the other's.
    await running.open("/setup");
    await startChecking(page);
    await running.open("/cleanup");
    await expect(page.getByText(copy("cleanup.reading.title", { count: 40 }))).toBeVisible();
    await page.getByRole("button", { name: copy("scan.line.pause") }).click();
    const resume = page
      .getByRole("main")
      .getByRole("button", { name: copy("overview.mast.paused.action") });
    await expect(resume).toBeVisible();
    const moves = page.getByRole("region", { name: copy("cleanup.moves.shaping") });
    await expect(moves.getByRole("link")).toHaveCount(0);
    await expect(
      moves.getByRole("button", { name: copy("cleanup.move.wait") }).first(),
    ).toBeDisabled();
    await expect.soft(page).toHaveScreenshot("cleanup-reading-light.png", {
      mask: [page.locator('[data-slot="scan-status-line"]')],
    });
    await app.evaluate(({ BrowserWindow }, next) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(next.width, next.height);
    }, SIZES[1]);
    await page.waitForFunction((width) => innerWidth === width, SIZES[1].width);
    await expect(resume).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a cleared mailbox that reads as an empty page instead of what was done and what is left.
test("clean up with every move done", async () => {
  const running = await cleanupAfterScan("light", SIZES[0], { documents: 0 });
  try {
    const { page } = running;
    const review = page.getByRole("main").getByRole("link", { name: /^Review \d/u });
    const done = page.getByText(copy("cleanup.done.title"));
    await expect(review.first()).toBeVisible();
    while (!(await done.isVisible())) {
      await review.first().click();
      const plan = page.getByRole("region", { name: copy("section.plan.label") });
      const act = plan.getByRole("button").last();
      // An unsubscribe asks first: its opener ends in "…".
      const asks = (await act.textContent())?.endsWith("…") === true;
      await act.click();
      if (asks) await plan.getByRole("alert").getByRole("button").last().click();
      await expect(page.getByText(/^Done: /u)).toBeVisible();
      await running.open("/cleanup");
      await expect(review.first().or(done)).toBeVisible();
    }
    await expect(page.getByRole("link", { name: copy("cleanup.done.activity") })).toBeVisible();
    await expect.soft(page).toHaveScreenshot("cleanup-done-light.png", {
      mask: [page.locator('[data-slot="scan-status-line"]')],
    });
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a signed-out account whose emails drop out of the moves without a word, or that blocks the other moves.
test("clean up with a signed-out account", async () => {
  const running = await cleanupAfterScan("light", SIZES[0], { signedOut: true });
  try {
    const { page } = running;
    await expect(
      page.getByRole("button", { name: copy("cleanup.signedOut.action") }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("main")
        .getByRole("link", { name: /^Review/u })
        .first(),
    ).toBeVisible();
    await shot(running, "cleanup-signed-out-light.png");
  } finally {
    await running.close();
  }
});
