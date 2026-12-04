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

// Guards: a first page that is never drawn under the strict CSP (no worker, no wasm), or drawn for a file that is not on the device.
test("Documents draws the first page of a saved PDF on this device", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await running.open("/documents");
    const drawn = page.locator('[data-slot="doc-preview"] img').first();
    await expect(drawn).toBeVisible({ timeout: 15_000 });
    expect(await drawn.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('[data-slot="doc-glyph"]').first()).toBeVisible();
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
