import { expect, type Page, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

const SIZES = [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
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
  await page.getByRole("main").locator(`a[href*="move=${type}"]`).first().click();
  await expect(page.getByRole("dialog", { name: copy(`type.${type}`) })).toBeVisible();
};

// Guards: a section whose picks cannot be confirmed in one step, whose plan moves nothing, or whose Undo does not bring the mail back.
test("a section confirms Pochi's picks in one inline step, says what it did, and Undo takes it back", async () => {
  const running = await scanned();
  const { page } = running;
  try {
    await openSection(page, "promotion");
    const bar = page.getByRole("region", { name: copy("section.plan.label") });
    await bar.getByRole("button", { name: /^Move [\d,]+ emails? to the Trash$/u }).click();
    await expect(page.getByText(/^Done: \d+ emails? moved/u)).toBeVisible();
    await page.getByRole("button", { name: copy("section.undo") }).click();
    // The panel stays open until the Undo has ended, and its button goes as soon as it starts.
    await expect(page.getByText(/^Undone: \d+ emails?/u)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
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

// Guards: a move panel or its open sender wider than the window, the last row hidden under the footer, or a sidebar that needs its own scrollbar at 1024x768.
test("a move panel and its sender fit the window, and the sidebar fits at 1024x768", async () => {
  const running = await scanned();
  const { app, page } = running;
  try {
    await openSection(page, "newsletter");
    const panel = page.getByRole("dialog");
    const overflow = () => panel.evaluate((element) => element.scrollWidth - element.clientWidth);
    for (const size of SIZES) {
      await app.evaluate(({ BrowserWindow }, next) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(next.width, next.height);
      }, size);
      await page.waitForFunction((next) => innerWidth === next.width, size);
      await panel.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
      const footer = await page
        .getByRole("region", { name: copy("section.plan.label") })
        .boundingBox();
      const last = await page.locator("li[data-row]").last().boundingBox();
      expect(
        (last?.y ?? 0) + (last?.height ?? 0),
        `last row above the footer at ${size.width}`,
      ).toBeLessThanOrEqual((footer?.y ?? 0) + 1);
      const opener = page.locator("li[data-row]").first().getByRole("button").nth(1);
      await opener.click();
      expect(await overflow(), `sender at ${size.width}`).toBe(0);
      await expect(
        panel.getByRole("button", { name: copy("section.action.trash") }),
      ).toBeInViewport();
      await panel.getByRole("button", { name: copy("type.newsletter") }).click();
      await expect(opener, `focus back at ${size.width}`).toBeFocused();
      expect(await overflow(), `list at ${size.width}`).toBe(0);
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

// Guards: a row reached with Tab but left under the panel's pinned footer in a short window.
test("Tab never leaves a row under the footer of a move panel", async () => {
  const running = await scanned();
  const { app, page } = running;
  try {
    await openSection(page, "newsletter");
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(1100, 600);
    });
    await page.waitForFunction(() => innerHeight === 600);
    const footer = page.getByRole("region", { name: copy("section.plan.label") });
    await expect(footer).toBeVisible();
    const rows = page.locator("li[data-row] button");
    await rows.first().focus();
    for (let index = 1; index < (await rows.count()); index += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.locator(":focus").boundingBox();
      const top = (await footer.boundingBox())?.y ?? 0;
      expect((focused?.y ?? 0) + (focused?.height ?? 0)).toBeLessThanOrEqual(top + 1);
    }
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
