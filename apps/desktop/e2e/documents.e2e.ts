import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";

// Guards: a Documents screen that counts nothing, cannot take a folder, or leaves a saved kind looking unsaved.
// The demo worker answers the folder dialog and writes in memory; the disk write itself is covered by the worker's tests.
test("Documents counts the kinds, takes a folder and shows them saved", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents");
    await expect(
      page.getByRole("heading", { level: 1, name: copy("documents.title") }),
    ).toBeVisible();
    await expect(page.getByText(copy("documents.progress", { saved: 0, count: 2 }))).toBeVisible();
    await expect(page.getByText(copy("documents.folder.none")).first()).toBeVisible();

    await page.getByRole("button", { name: copy("documents.folder.choose") }).click();
    await expect(
      page.getByText(copy("documents.folder.current", { folder: "/Demo/Documents" })).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: copy("documents.save", { count: 4 }) }).click();
    await expect(
      page.getByText(copy("documents.result", { saved: 4, already: 0, failed: 0 })),
    ).toBeVisible();
    await expect(page.getByText(copy("documents.progress", { saved: 2, count: 2 }))).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
