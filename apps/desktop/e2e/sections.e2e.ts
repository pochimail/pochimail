import { expect, type Page, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

// `sheets`: how many sheets an opened sender takes, one below the desktop breakpoint.
const SIZES = [
  { width: 720, height: 560, sheets: 1 },
  { width: 1024, height: 768, sheets: 1 },
  { width: 1280, height: 800, sheets: 0 },
] as const;

async function scanned() {
  const running = await launchApp({ firstRun: true, scanPaceMs: FIRST_SCAN_PACE_MS });
  await running.open("/connect");
  await walkToSetup(running.page);
  await startChecking(running.page);
  await waitForScan(running.page);
  return running;
}

const openSection = async (page: Page, type: "newsletter" | "promotion") => {
  await page
    .getByRole("navigation", { name: copy("nav.label") })
    .getByRole("link", { name: copy("nav.cleanUp") })
    .click();
  await page.getByRole("main").locator(`a[href^="/type/${type}"]`).first().click();
  await expect(page.getByRole("link", { name: copy("section.allMoves") })).toBeVisible();
};

// Guards: a section whose picks cannot be confirmed in one step, whose plan moves nothing, or whose Undo does not bring the mail back.
test("a section confirms Pochi's picks in one inline step, says what it did, and Undo takes it back", async () => {
  const running = await scanned();
  const { page } = running;
  try {
    await openSection(page, "promotion");
    const bar = page.getByRole("region", { name: copy("section.plan.label") });
    await expect(bar.getByRole("heading", { name: /^Move [\d,]+ emails? from/u })).toBeVisible();
    await bar.getByRole("button", { name: /^Move [\d,]+ emails? to the Trash$/u }).click();
    await expect(page.getByText(/^Done: \d+ emails? moved/u)).toBeVisible();
    await page.getByRole("button", { name: copy("section.undo") }).click();
    await expect(page.getByRole("button", { name: copy("section.undo") })).toBeHidden();

    await page.getByRole("link", { name: copy("activity.title") }).click();
    await expect(page.getByText(copy("activity.undone"), { exact: true }).first()).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: people mail offered as a list to clean (ADR 0021), or a decision taken without the person (ADR 0012).
test("Personal has no list, and a sender Pochi is unsure of is never pre-picked", async () => {
  const running = await scanned();
  const { page } = running;
  try {
    const nav = page.getByRole("navigation", { name: copy("nav.label") });
    await expect(nav.getByRole("link", { name: copy("nav.cleanUp") })).toBeVisible();
    await expect(nav.getByRole("link", { name: copy("type.newsletter") })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: copy("type.personal") })).toHaveCount(0);

    await openSection(page, "newsletter");
    const call = page.locator("section", {
      has: page.getByRole("heading", { name: copy("section.group.call") }),
    });
    await expect(call.getByRole("button", { name: /^Pick / }).first()).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a section or its sender panel wider than the window (sideways scrolling), the last row hidden under the plan, or a sidebar that needs its own scrollbar at 1024x768.
test("a section and its sender panel fit the window, and the sidebar fits at 1024x768", async () => {
  const running = await scanned();
  const { app, page } = running;
  try {
    await openSection(page, "newsletter");
    const screen = page.locator('[data-slot="sidebar-inset"]');
    const overflow = () => screen.evaluate((element) => element.scrollWidth - element.clientWidth);
    for (const size of SIZES) {
      await app.evaluate(({ BrowserWindow }, next) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(next.width, next.height);
      }, size);
      await page.waitForFunction((next) => innerWidth === next.width, size);
      await page.locator("li[data-row]").first().getByRole("button").nth(1).click();
      expect(await overflow(), `list and panel at ${size.width}`).toBe(0);
      // Under the desktop breakpoint the panel is a sheet over the page: close it to reach the list.
      const sheet = page.getByRole("dialog");
      await expect(sheet, `sheet at ${size.width}`).toHaveCount(size.sheets);
      if (size.sheets > 0) {
        await expect(
          sheet.getByRole("button", { name: copy("section.action.trash") }),
        ).toBeInViewport();
        await page.keyboard.press("Escape");
        await expect(sheet).toHaveCount(0);
      }
      await screen.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
      const card = await page
        .getByRole("region", { name: copy("section.plan.label") })
        .boundingBox();
      const last = await page.locator("li[data-row]").last().boundingBox();
      expect(
        (last?.y ?? 0) + (last?.height ?? 0),
        `last row above the card at ${size.width}`,
      ).toBeLessThanOrEqual(card?.y ?? 0);
      if (size.width === 1024) {
        const sidebar = page.locator('[data-slot="sidebar-content"]');
        expect(await sidebar.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(
          0,
        );
      }
    }
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
