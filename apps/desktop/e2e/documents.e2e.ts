import { expect, type Page, test } from "@playwright/test";
import { DEMO_CHOSEN_FOLDER } from "#worker/demo-documents.ts";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { settledDocuments } from "./settled-pages.ts";

const pastTheWindow = (page: Page) =>
  page.evaluate(() => [
    ...[...document.querySelectorAll("main *, [role=dialog] *")]
      .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 0.5)
      .map((element) => element.getAttribute("data-slot") ?? element.tagName),
    ...(document.documentElement.scrollWidth > window.innerWidth ? ["scrolls sideways"] : []),
  ]);

// Guards: a Documents screen that counts nothing, saves without showing where each kind goes, or leaves a saved kind looking unsaved.
test("Documents shows the tabs, confirms by destination, saves and says they are copies", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents");
    await expect(
      page.getByRole("heading", { level: 1, name: copy("documents.title") }),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: /^Invoices \d/u })).toBeVisible();
    await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toBeVisible();

    await page.getByRole("button", { name: /^Save [\d,]+ documents$/u }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("~/Finance/Invoices")).toBeVisible();
    await dialog.getByRole("button", { name: /^Save [\d,]+ documents$/u }).click();
    await expect(page.getByText(/^Saved \d+ documents\./u)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Save \d/u })).toHaveCount(0);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a row that only answers on its text, or one that moves the rows around it when pointed at or pressed.
test("Documents opens a row from anywhere on it and holds still under the pointer", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents");
    const row = page.getByRole("tabpanel").getByRole("listitem").first();
    const next = page.getByRole("tabpanel").getByRole("listitem").nth(1);
    await expect(row).toBeVisible();
    await settledDocuments(page);
    const before = [await row.boundingBox(), await next.boundingBox()];
    const view = await page.evaluate(() => `window ${innerWidth}x${innerHeight}`);
    await row.hover();
    expect([await row.boundingBox(), await next.boundingBox()], view).toEqual(before);
    const box = before[0];
    if (!box) throw new Error("the row has no box");
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest("button")?.getAttribute("aria-label"),
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      ),
    ).toMatch(/^Details: /u);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

test("Documents with nothing in it lets Pochi sleep instead of showing empty tabs", async () => {
  const running = await launchApp({ documents: 0 });
  const { page } = running;
  try {
    await running.open("/documents");
    await expect(page.getByText(copy("documents.says.empty"))).toBeVisible();
    await expect(page.getByRole("tablist")).toHaveCount(0);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a 720 window where the tabs or rows push the page sideways.
test("Documents fits a 720 window without scrolling sideways, down to the list", async () => {
  const running = await launchApp({
    documents: 1000,
    size: { width: 720, height: 560 },
    exactSize: true,
  });
  const { page } = running;
  try {
    await running.open("/documents");
    const more = page.getByRole("button", { name: copy("documents.more") });
    await more.scrollIntoViewIfNeeded();
    await expect(more).toBeInViewport();
    expect(await pastTheWindow(page)).toEqual([]);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: a long folder path that pushes the screen sideways or hides Change.
for (const size of [
  { width: 720, height: 560 },
  { width: 1024, height: 768 },
] as const) {
  test(`Documents keeps a 200-character folder within a ${size.width} window`, async () => {
    const folder = DEMO_CHOSEN_FOLDER;
    const running = await launchApp({ size });
    const { page } = running;
    try {
      await page.waitForFunction((want) => innerWidth === want, size.width);
      await running.open("/documents?kind=payslip");
      const change = page.getByRole("button", {
        name: copy("documents.change.for", { kind: copy("documents.kind.payslip") }),
      });
      await change.click();
      const short = "~/Archives_and_old_statements/…/Scanned_papers_kept";
      await expect(
        page.getByText(copy("documents.folder.current", { folder: short })),
      ).toBeVisible();
      await change.scrollIntoViewIfNeeded();
      await expect(change).toBeInViewport({ ratio: 1 });
      expect(await pastTheWindow(page)).toEqual([]);

      await page.getByRole("button", { name: copy("documents.default.pick") }).click();
      await expect(page.getByTitle(folder, { exact: true }).first()).toBeVisible();
      expect(await pastTheWindow(page)).toEqual([]);

      await page.getByRole("button", { name: /^Save [\d,]+ documents$/u }).click();
      await expect(page.getByRole("dialog").getByTitle(folder).first()).toBeVisible();
      expect(await pastTheWindow(page)).toEqual([]);
      expect(running.problems).toEqual([]);
    } finally {
      await running.close();
    }
  });
}
