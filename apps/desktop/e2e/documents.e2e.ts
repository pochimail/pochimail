import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";

// Guards: a Documents screen that lists nothing, cannot take a folder, or leaves a saved row looking unsaved.
// The demo worker answers the folder dialog and writes in memory; the disk write itself is covered by the worker's tests.
test("Documents lists the senders with documents, takes a folder and shows a saved row as saved", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents");
    await expect(
      page.getByRole("heading", { level: 1, name: copy("documents.title") }),
    ).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /northwind\.example/u })).toBeVisible();
    await expect(page.getByText(copy("documents.folder.none"))).toBeVisible();

    await page.getByRole("button", { name: copy("documents.folder.choose") }).click();
    await expect(
      page.getByText(copy("documents.folder.current", { folder: "/Demo/Documents" })),
    ).toBeVisible();

    await page.getByRole("checkbox", { name: /northwind\.example/u }).click();
    await page.getByRole("button", { name: copy("documents.save", { count: 1 }) }).click();
    await expect(
      page.getByText(copy("documents.result", { saved: 2, already: 0, failed: 0 })),
    ).toBeVisible();
    await expect(page.getByText(new RegExp(`${copy("documents.saved")}$`, "u"))).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
