import { expect, type Page, test } from "@playwright/test";
import { DEMO_CHOSEN_FOLDER } from "#worker/demo-documents.ts";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";

/** What reaches past the right edge of the window, and whether the page scrolls sideways: both empty on a screen that fits. */
const pastTheWindow = (page: Page) =>
  page.evaluate(() => [
    ...[...document.querySelectorAll("main *, [role=dialog] *")]
      .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 0.5)
      .map((element) => element.getAttribute("data-slot") ?? element.tagName),
    ...(document.documentElement.scrollWidth > window.innerWidth ? ["scrolls sideways"] : []),
  ]);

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
    expect(await pastTheWindow(page)).toEqual([]);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a long folder path that pushes the screen sideways or hides Change, and a Change that also picks its card.
for (const size of [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
] as const) {
  test(`Documents keeps a 200-character folder within a ${size.width} window, and the whole card picks its kind`, async () => {
    const folder = DEMO_CHOSEN_FOLDER;
    const running = await launchApp({ size });
    const { page } = running;
    try {
      // A screen no taller than 768 (macOS runners) keeps the window shorter: wait for the width only, the checks use the height it got.
      await page.waitForFunction((want) => innerWidth === want, size.width);
      await running.open("/documents");
      const payslips = page.getByRole("button", { name: /^Payslips \d/u });
      const change = page.getByRole("button", {
        name: copy("documents.change.for", { kind: copy("documents.kind.payslip") }),
      });
      await expect(payslips).toHaveAttribute("aria-pressed", "false");
      await change.click();
      const saving = copy("documents.folder.current", { folder });
      await expect(page.getByText(saving)).toBeVisible();
      await expect(payslips).toHaveAttribute("aria-pressed", "false");
      await expect(change).toBeInViewport({ ratio: 1 });
      expect(await pastTheWindow(page)).toEqual([]);
      // The card's own button covers the folder text: what a person points at there must still name the whole path, and pick the card.
      const text = await page.getByText(saving).boundingBox();
      if (text === null) throw new Error("the folder text has no box");
      const at = { x: text.x + text.width / 2, y: text.y + text.height / 2 };
      expect(
        await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest("[title]")?.getAttribute("title"),
          at,
        ),
      ).toBe(saving);
      await page.mouse.click(at.x, at.y);
      await expect(payslips).toHaveAttribute("aria-pressed", "true");

      await page
        .getByRole("button", { name: /^Show the details of /u })
        .first()
        .click();
      await expect(
        page.getByRole("complementary").getByTitle(copy("documents.folder.current", { folder })),
      ).toBeVisible();
      expect(await pastTheWindow(page)).toEqual([]);

      await page.getByRole("button", { name: copy("documents.default.pick") }).click();
      await expect(page.getByTitle(folder, { exact: true })).toBeVisible();
      expect(await pastTheWindow(page)).toEqual([]);

      await page.getByRole("button", { name: /^Save all \d+$/u }).click();
      await expect(page.getByRole("dialog").getByText(folder).first()).toBeVisible();
      expect(await pastTheWindow(page)).toEqual([]);
      expect(running.problems).toEqual([]);
    } finally {
      await running.close();
    }
  });
}
