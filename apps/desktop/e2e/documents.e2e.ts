import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";

// Guards: a Documents screen that counts nothing, saves without showing where each kind goes, or leaves a saved kind looking unsaved.
// The demo worker writes in memory; the disk write itself is covered by the worker's tests.
test("Documents shows the kinds, confirms by destination, saves and says they are copies", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents");
    await expect(
      page.getByRole("heading", { level: 1, name: copy("documents.title") }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Invoices \d/u })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: copy("documents.issuers.title") }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^Save all \d+$/u }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("~/Finance/Invoices")).toBeVisible();
    await dialog.getByRole("button", { name: /^Save all \d+$/u }).click();
    await expect(page.getByText(/^I saved \d+ documents\./u)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Save all/u })).toHaveCount(0);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a saved scan never drawn under the strict CSP, or a PDF drawn at all.
test("Documents draws a saved scan on this device and shows a PDF's glyph", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents?kind=id");
    const drawn = page.locator('[data-slot="doc-preview"] img').first();
    await expect(drawn).toBeVisible({ timeout: 15_000 });
    expect(await drawn.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole("button", { name: /^Invoices \d/u }).click();
    await expect(page.locator('[data-slot="doc-glyph"]').first()).toBeVisible();
    await expect(page.locator('[data-slot="doc-preview"] img')).toHaveCount(0);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

test("Documents with nothing in it lets Pochi sleep instead of showing empty cards", async () => {
  const running = await launchApp({ documents: 0 });
  const { page } = running;
  try {
    await running.open("/documents");
    await expect(page.getByText(copy("documents.says.empty"))).toBeVisible();
    await expect(page.getByRole("heading", { name: copy("documents.issuers.title") })).toHaveCount(
      0,
    );
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a 720 window where the cards, strips or issuer rows push the page sideways.
test("Documents fits a 720 window without scrolling sideways, down to the issuers", async () => {
  const running = await launchApp({
    documents: 1000,
    size: { width: 720, height: 560 },
    exactSize: true,
  });
  const { page } = running;
  try {
    await running.open("/documents");
    const issuers = page.getByRole("heading", { name: copy("documents.issuers.title") });
    await issuers.scrollIntoViewIfNeeded();
    await expect(issuers).toBeInViewport();
    const past = await page.evaluate(() =>
      [...document.querySelectorAll("main *")]
        .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 0.5)
        .map((element) => element.getAttribute("data-slot") ?? element.tagName),
    );
    expect(past).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
