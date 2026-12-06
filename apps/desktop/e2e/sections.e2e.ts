import { expect, type Page, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

const SIZES = [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
  { width: 1280, height: 900 },
] as const;

async function scanned() {
  const running = await launchApp({ firstRun: true, scanPaceMs: FIRST_SCAN_PACE_MS });
  await running.open("/welcome");
  await walkToSetup(running.page);
  await startChecking(running.page);
  await waitForScan(running.page);
  return running;
}

const openSection = async (page: Page, type: "newsletter" | "promotion" | "personal") => {
  await page
    .getByRole("navigation", { name: copy("nav.label") })
    .getByRole("link", { name: copy(`type.${type}`) })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: copy(`type.${type}`) })).toBeVisible();
};

// Guards: a section whose picks cannot be confirmed in one step, whose plan moves nothing, or whose Undo does not bring the mail back.
test("a section confirms Pochi's picks in one inline step, says what it did, and Undo takes it back", async () => {
  const running = await scanned();
  const { page } = running;
  try {
    await openSection(page, "promotion");
    const bar = page.getByRole("region", { name: copy("section.plan.label") });
    const ask = bar.getByRole("button", { name: /^Move [\d,]+ emails? to the Trash…$/u });
    const act = (await ask.innerText()).replace(/…$/u, "");
    await ask.click();
    await expect(bar.getByRole("heading", { name: /^Move [\d,]+ emails? from/u })).toBeVisible();
    await bar.getByRole("button", { name: act, exact: true }).click();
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

// Guards: people mail offered for cleanup, or a decision taken without the person (ADR 0012).
test("Personal is a read-only list, and a sender Pochi is unsure of is never pre-picked", async () => {
  const running = await scanned();
  const { page } = running;
  try {
    await openSection(page, "personal");
    await expect(page.getByText(copy("section.readOnly"))).toBeVisible();
    await expect(page.getByRole("button", { name: /^Pick / })).toHaveCount(0);
    await expect(page.getByRole("region", { name: copy("section.plan.label") })).toHaveCount(0);

    await openSection(page, "newsletter");
    await page.getByRole("tab", { name: copy("section.view.list") }).click();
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

// Guards: a section, its sender panel or its stack wider than the window (sideways scrolling), or a sidebar that needs its own scrollbar at 1024x768.
test("every view of a section fits the window, and the sidebar fits at 1024x768", async () => {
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
      await page.getByRole("tab", { name: copy("section.view.map") }).click();
      await page.locator('[data-slot="sender-box"]').first().click();
      expect(await overflow(), `map and panel at ${size.width}`).toBe(0);
      await page.getByRole("tab", { name: copy("section.view.list") }).click();
      await page
        .getByRole("region", { name: copy("section.plan.label") })
        .getByRole("button", { name: /…$/u })
        .click();
      expect(await overflow(), `list and confirmation at ${size.width}`).toBe(0);
      await page.getByRole("button", { name: copy("review.confirm.cancel") }).click();
      await page
        .getByRole("button", { name: copy("section.group.oneByOne") })
        .first()
        .click();
      expect(await overflow(), `stack at ${size.width}`).toBe(0);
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
